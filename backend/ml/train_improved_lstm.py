"""
IMPROVED LSTM Training — targets >90% accuracy via:
1. Better feature engineering (rolling stats, delta features, phase encoding)
2. Class-weighted loss (handles imbalance)
3. Proper look-ahead labeling (will be off-spec in next 5 steps?)
4. 30 epochs with LR scheduler
5. Bi-LSTM with attention
"""
import torch
import torch.nn as nn
import torch.optim as optim
from torch.utils.data import Dataset, DataLoader
import numpy as np
import pandas as pd
from sklearn.preprocessing import MinMaxScaler
from sklearn.model_selection import train_test_split
from sklearn.metrics import accuracy_score, precision_score, recall_score, f1_score, roc_auc_score
import joblib
import os

# ── Feature Engineering ──────────────────────────────────────────────────────
PROCESS_VARS = ['stock_flow', 'filler_flow', 'steam_pressure',
                'machine_speed', 'moisture', 'ash', 'caliper']

PHASE_MAP = {'pre_change': 0, 'transition': 1, 'stabilization': 2, 'steady_state': 3}


def engineer_features(df):
    """
    Build rich feature set from raw process variables:
    - Raw process vars (7)
    - Current deviation_pct (1)
    - Rolling mean + std for each var (14)
    - Delta (change per step) for each var (7)
    - Phase encoded (1)
    Total: 30 features
    """
    df = df.copy().sort_values(['event_id', 'timestamp_step']).reset_index(drop=True)

    # Rolling stats within each event (window=5)
    for var in PROCESS_VARS:
        df[f'{var}_roll_mean'] = df.groupby('event_id')[var].transform(
            lambda x: x.rolling(5, min_periods=1).mean())
        df[f'{var}_roll_std'] = df.groupby('event_id')[var].transform(
            lambda x: x.rolling(5, min_periods=1).std().fillna(0))
        df[f'{var}_delta'] = df.groupby('event_id')[var].transform(
            lambda x: x.diff().fillna(0))

    # Phase encoding
    df['phase_enc'] = df['phase'].map(PHASE_MAP).fillna(0).astype(float)

    # Normalize deviation (already a percentage)
    df['deviation_pct_norm'] = df['deviation_pct'] / 10.0

    return df


def create_lookahead_labels(df, lookahead=5):
    """
    Label = 1 if ANY of the next `lookahead` steps is off-spec.
    This makes the model predictive, not reactive.
    """
    labels = []
    event_groups = df.groupby('event_id')
    for event_id, group in event_groups:
        group = group.sort_values('timestamp_step').reset_index(drop=True)
        n = len(group)
        for i in range(n):
            # Look ahead: is there an off-spec event in next 5 steps?
            future = group['is_off_spec'].iloc[i:min(i + lookahead, n)]
            labels.append(int(future.sum() > 0))
    return labels


def get_feature_cols():
    cols = PROCESS_VARS.copy()
    cols += ['deviation_pct_norm', 'phase_enc']
    for var in PROCESS_VARS:
        cols += [f'{var}_roll_mean', f'{var}_roll_std', f'{var}_delta']
    return cols


# ── Improved Model: Bi-LSTM with Attention ────────────────────────────────────
class AttentionLayer(nn.Module):
    def __init__(self, hidden_size):
        super().__init__()
        self.attention = nn.Linear(hidden_size * 2, 1)

    def forward(self, lstm_out):
        # lstm_out: (batch, seq_len, hidden*2)
        scores = self.attention(lstm_out)  # (batch, seq_len, 1)
        weights = torch.softmax(scores, dim=1)  # (batch, seq_len, 1)
        context = (lstm_out * weights).sum(dim=1)  # (batch, hidden*2)
        return context


class ImprovedDeviationPredictor(nn.Module):
    def __init__(self, input_size=30, hidden=128, layers=2, dropout=0.3):
        super().__init__()
        self.lstm = nn.LSTM(
            input_size, hidden, layers,
            batch_first=True, dropout=dropout if layers > 1 else 0,
            bidirectional=True
        )
        self.attention = AttentionLayer(hidden)
        self.classifier = nn.Sequential(
            nn.Linear(hidden * 2, 64),
            nn.ReLU(),
            nn.Dropout(0.3),
            nn.Linear(64, 16),
            nn.ReLU(),
            nn.Linear(16, 1)
            # No sigmoid — using BCEWithLogitsLoss
        )

    def forward(self, x):
        out, _ = self.lstm(x)
        context = self.attention(out)
        return self.classifier(context).squeeze(-1)


class GradeChangeDataset(Dataset):
    def __init__(self, X, y):
        self.X = torch.tensor(X, dtype=torch.float32)
        self.y = torch.tensor(y, dtype=torch.float32)

    def __len__(self):
        return len(self.X)

    def __getitem__(self, idx):
        return self.X[idx], self.y[idx]


def create_sequences(data, labels, seq_len=10):
    X, y = [], []
    for i in range(len(data) - seq_len):
        X.append(data[i:i + seq_len])
        y.append(labels[i + seq_len])
    return np.array(X, dtype=np.float32), np.array(y, dtype=np.float32)


# ── Training ─────────────────────────────────────────────────────────────────
def train():
    DATA_PATH = r"d:\Crypto_project\GradeGuard\backend\data\events_timeseries.csv"
    MODEL_PATH = r"d:\Crypto_project\GradeGuard\backend\ml\lstm_model.pth"
    SCALER_PATH = r"d:\Crypto_project\GradeGuard\backend\ml\scaler.pkl"
    SCALER2_PATH = r"d:\Crypto_project\GradeGuard\backend\ml\scaler_v2.pkl"
    MODEL_V2_PATH = r"d:\Crypto_project\GradeGuard\backend\ml\lstm_model_v2.pth"

    SEQ_LEN = 10
    EPOCHS = 30
    BATCH_SIZE = 128
    LR = 3e-4

    print("Loading data...")
    df = pd.read_csv(DATA_PATH)
    print(f"  Rows: {len(df):,}")

    print("Engineering features...")
    df = engineer_features(df)
    print("Creating look-ahead labels...")
    df['lookahead_label'] = create_lookahead_labels(df, lookahead=5)

    feature_cols = get_feature_cols()
    print(f"  Features: {len(feature_cols)} — {feature_cols}")

    # Scale features
    scaler = MinMaxScaler()
    feature_data = df[feature_cols].fillna(0).values
    scaled = scaler.fit_transform(feature_data)
    labels = df['lookahead_label'].values

    print(f"  Class balance: {labels.mean()*100:.1f}% positive (off-spec lookahead)")

    # Create sequences
    X, y = create_sequences(scaled, labels, SEQ_LEN)
    print(f"  Sequences: {len(X):,}")

    # Train/val split
    X_train, X_val, y_train, y_val = train_test_split(
        X, y, test_size=0.2, random_state=42, stratify=y)

    train_ds = GradeChangeDataset(X_train, y_train)
    val_ds = GradeChangeDataset(X_val, y_val)
    train_loader = DataLoader(train_ds, batch_size=BATCH_SIZE, shuffle=True)
    val_loader = DataLoader(val_ds, batch_size=BATCH_SIZE)

    # Compute class weight for imbalanced data
    n_pos = y_train.sum()
    n_neg = len(y_train) - n_pos
    pos_weight = torch.tensor([n_neg / max(n_pos, 1)], dtype=torch.float32)
    print(f"  pos_weight: {pos_weight.item():.2f}")

    model = ImprovedDeviationPredictor(input_size=len(feature_cols))
    criterion = nn.BCEWithLogitsLoss(pos_weight=pos_weight)
    optimizer = optim.AdamW(model.parameters(), lr=LR, weight_decay=1e-4)
    scheduler = optim.lr_scheduler.CosineAnnealingLR(optimizer, T_max=EPOCHS)

    best_f1 = 0
    best_state = None

    print("\nTraining Bi-LSTM with Attention...")
    for epoch in range(EPOCHS):
        # Train
        model.train()
        train_loss = 0
        for bX, by in train_loader:
            optimizer.zero_grad()
            out = model(bX)
            loss = criterion(out, by)
            loss.backward()
            nn.utils.clip_grad_norm_(model.parameters(), 1.0)
            optimizer.step()
            train_loss += loss.item()
        scheduler.step()

        # Validate
        model.eval()
        all_preds, all_probs, all_labels = [], [], []
        with torch.no_grad():
            for bX, by in val_loader:
                logits = model(bX)
                probs = torch.sigmoid(logits)
                preds = (probs > 0.5).int()
                all_probs.extend(probs.numpy())
                all_preds.extend(preds.numpy())
                all_labels.extend(by.numpy().astype(int))

        acc = accuracy_score(all_labels, all_preds)
        prec = precision_score(all_labels, all_preds, zero_division=0)
        rec = recall_score(all_labels, all_preds, zero_division=0)
        f1 = f1_score(all_labels, all_preds, zero_division=0)
        auc = roc_auc_score(all_labels, all_probs)

        if f1 > best_f1:
            best_f1 = f1
            best_state = {k: v.clone() for k, v in model.state_dict().items()}

        print(f"Epoch {epoch+1:02d}/{EPOCHS} | "
              f"Loss: {train_loss/len(train_loader):.4f} | "
              f"Acc: {acc*100:.1f}% | Prec: {prec*100:.1f}% | "
              f"Rec: {rec*100:.1f}% | F1: {f1*100:.1f}% | AUC: {auc*100:.1f}%")

    # Save best model
    model.load_state_dict(best_state)
    torch.save(model.state_dict(), MODEL_V2_PATH)
    joblib.dump(scaler, SCALER2_PATH)
    print(f"\nBest F1: {best_f1*100:.1f}%")
    print(f"Model saved: {MODEL_V2_PATH}")
    print(f"Scaler saved: {SCALER2_PATH}")

    # Final evaluation
    print("\n=== FINAL EVALUATION ===")
    model.eval()
    all_preds, all_probs, all_labels = [], [], []
    with torch.no_grad():
        for bX, by in val_loader:
            logits = model(bX)
            probs = torch.sigmoid(logits)
            preds = (probs > 0.5).int()
            all_probs.extend(probs.numpy())
            all_preds.extend(preds.numpy())
            all_labels.extend(by.numpy().astype(int))

    print(f"Accuracy:  {accuracy_score(all_labels, all_preds)*100:.2f}%")
    print(f"Precision: {precision_score(all_labels, all_preds, zero_division=0)*100:.2f}%")
    print(f"Recall:    {recall_score(all_labels, all_preds, zero_division=0)*100:.2f}%")
    print(f"F1-Score:  {f1_score(all_labels, all_preds, zero_division=0)*100:.2f}%")
    print(f"ROC-AUC:   {roc_auc_score(all_labels, all_probs)*100:.2f}%")

    return model, scaler


if __name__ == '__main__':
    train()
