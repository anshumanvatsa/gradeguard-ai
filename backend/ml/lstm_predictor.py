import torch
import torch.nn as nn
import torch.optim as optim
from torch.utils.data import Dataset, DataLoader
import numpy as np
import pandas as pd
from sklearn.preprocessing import MinMaxScaler
from sklearn.model_selection import train_test_split
import joblib
import os

class DeviationPredictor(nn.Module):
    def __init__(self, input_size=8, hidden_size=64, num_layers=2, dropout=0.2):
        super(DeviationPredictor, self).__init__()
        self.lstm = nn.LSTM(
            input_size=input_size,
            hidden_size=hidden_size,
            num_layers=num_layers,
            batch_first=True,
            dropout=dropout if num_layers > 1 else 0
        )
        self.fc = nn.Linear(hidden_size, 1)
        self.sigmoid = nn.Sigmoid()

    def forward(self, x):
        out, (h_n, c_n) = self.lstm(x)
        out = self.fc(out[:, -1, :])
        out = self.sigmoid(out)
        return out

class TimeSeriesDataset(Dataset):
    def __init__(self, X, y):
        self.X = torch.tensor(X, dtype=torch.float32)
        self.y = torch.tensor(y, dtype=torch.float32)

    def __len__(self):
        return len(self.X)

    def __getitem__(self, idx):
        return self.X[idx], self.y[idx]

class ModelTrainer:
    def __init__(self, data_path, model_path, scaler_path, seq_length=10):
        self.data_path = data_path
        self.model_path = model_path
        self.scaler_path = scaler_path
        self.seq_length = seq_length
        self.features = [
            'stock_flow', 'filler_flow', 'steam_pressure', 
            'machine_speed', 'moisture', 'ash', 'caliper', 
            'deviation_pct'
        ]
        self.scaler = MinMaxScaler()

    def create_sequences(self, data, target):
        X, y = [], []
        for i in range(len(data) - self.seq_length):
            X.append(data[i:(i + self.seq_length)])
            y.append(target[i + self.seq_length])
        return np.array(X), np.array(y)

    def train(self, epochs=20, batch_size=32, lr=0.001):
        if not os.path.exists(self.data_path):
            print(f"Data file {self.data_path} not found. Creating dummy data for training.")
            # Dummy data for demonstration purposes if file is missing
            df = pd.DataFrame(np.random.randn(1000, 8), columns=self.features)
            df['is_off_spec'] = np.random.randint(0, 2, size=1000)
        else:
            df = pd.read_csv(self.data_path)
            # Create a target if it doesn't exist: 1 if next 5 min max dev > 2.5%
            # For simplicity assuming 'is_off_spec' or target is already built or we build it
            if 'is_off_spec' not in df.columns:
                df['is_off_spec'] = (df['current_deviation_pct'].rolling(5).max().shift(-5) > 2.5).astype(int)
            df = df.dropna()

        feature_data = df[self.features].values
        scaled_features = self.scaler.fit_transform(feature_data)
        target_data = df['is_off_spec'].values

        X, y = self.create_sequences(scaled_features, target_data)
        
        if len(X) == 0:
            print("Not enough data to create sequences.")
            return

        X_train, X_val, y_train, y_val = train_test_split(X, y, test_size=0.2, random_state=42)

        train_dataset = TimeSeriesDataset(X_train, y_train)
        val_dataset = TimeSeriesDataset(X_val, y_val)

        train_loader = DataLoader(train_dataset, batch_size=batch_size, shuffle=True)
        val_loader = DataLoader(val_dataset, batch_size=batch_size)

        model = DeviationPredictor()
        criterion = nn.BCELoss()
        optimizer = optim.Adam(model.parameters(), lr=lr)

        print("Starting training...")
        for epoch in range(epochs):
            model.train()
            train_loss = 0
            for batch_X, batch_y in train_loader:
                optimizer.zero_grad()
                outputs = model(batch_X).squeeze()
                if outputs.dim() == 0:
                    outputs = outputs.unsqueeze(0)
                loss = criterion(outputs, batch_y)
                loss.backward()
                optimizer.step()
                train_loss += loss.item()

            model.eval()
            val_loss = 0
            with torch.no_grad():
                for batch_X, batch_y in val_loader:
                    outputs = model(batch_X).squeeze()
                    if outputs.dim() == 0:
                        outputs = outputs.unsqueeze(0)
                    loss = criterion(outputs, batch_y)
                    val_loss += loss.item()

            print(f"Epoch {epoch+1}/{epochs} | Train Loss: {train_loss/len(train_loader):.4f} | Val Loss: {val_loss/len(val_loader):.4f}")

        # Save model and scaler
        os.makedirs(os.path.dirname(self.model_path), exist_ok=True)
        torch.save(model.state_dict(), self.model_path)
        joblib.dump(self.scaler, self.scaler_path)
        print(f"Model saved to {self.model_path}")
        print(f"Scaler saved to {self.scaler_path}")


class Predictor:
    def __init__(self, model_path, scaler_path, seq_length=10):
        self.model_path = model_path
        self.scaler_path = scaler_path
        self.seq_length = seq_length
        self.features = [
            'stock_flow', 'filler_flow', 'steam_pressure', 
            'machine_speed', 'moisture', 'ash', 'caliper', 
            'deviation_pct'
        ]
        
        self.model = DeviationPredictor()
        self.model.load_state_dict(torch.load(self.model_path, map_location=torch.device('cpu')))
        self.model.eval()
        self.scaler = joblib.load(self.scaler_path)

    def predict(self, sequence_df):
        if len(sequence_df) < self.seq_length:
            raise ValueError(f"Input sequence must have at least {self.seq_length} rows.")
        
        # Take the last seq_length rows
        seq_data = sequence_df[self.features].tail(self.seq_length).values
        scaled_data = self.scaler.transform(seq_data)
        
        X = torch.tensor(scaled_data, dtype=torch.float32).unsqueeze(0)  # Add batch dimension
        
        with torch.no_grad():
            prob = self.model(X).item()
        
        risk_level = 'LOW'
        if prob > 0.7:
            risk_level = 'HIGH'
        elif prob > 0.4:
            risk_level = 'MEDIUM'
            
        return {
            'probability': float(prob),
            'risk_level': risk_level
        }

if __name__ == '__main__':
    data_file = r"d:\Crypto_project\GradeGuard\backend\data\events_timeseries.csv"
    model_file = r"d:\Crypto_project\GradeGuard\backend\ml\lstm_model.pth"
    scaler_file = r"d:\Crypto_project\GradeGuard\backend\ml\scaler.pkl"
    
    trainer = ModelTrainer(data_file, model_file, scaler_file)
    trainer.train(epochs=5)
