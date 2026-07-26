import pandas as pd
import numpy as np
import xgboost as xgb
import shap
import joblib
import os
from sklearn.model_selection import train_test_split

def find_lagged_correlations(df, target='deviation_pct', max_lag=10):
    PROCESS_VARS = ['stock_flow', 'filler_flow', 'steam_pressure', 'machine_speed', 'moisture', 'ash', 'caliper']
    correlations = {}
    features = [col for col in PROCESS_VARS if col in df.columns and col != target]

    
    for feature in features:
        for lag in range(1, max_lag + 1):
            lagged_feature = df[feature].shift(lag)
            # Calculate correlation, handling NaNs
            valid_idx = ~lagged_feature.isna() & ~df[target].isna()
            if valid_idx.sum() > 0:
                corr = np.corrcoef(lagged_feature[valid_idx], df[target][valid_idx])[0, 1]
                
                if abs(corr) > 0.3:
                    key = f"{feature}_lag{lag}"
                    value = float(corr)
                    
                    if lag > 2 and abs(corr) > 0.5:
                        correlations[key] = {'correlation': value, 'NEW_DISCOVERY': True}
                    else:
                        correlations[key] = {'correlation': value, 'NEW_DISCOVERY': False}
                        
    return correlations

class Explainer:
    def __init__(self, model_path=r"d:\Crypto_project\GradeGuard\backend\ml\xgb_model.pkl"):
        self.model_path = model_path
        self.model = None
        self.explainer = None
        self.correlations = {}
        self.features = [
            'stock_flow', 'filler_flow', 'steam_pressure', 
            'machine_speed', 'moisture', 'ash', 'caliper'
        ]

    def train(self, csv_path):
        if not os.path.exists(csv_path):
            print(f"Data file {csv_path} not found. Creating dummy data.")
            df = pd.DataFrame(np.random.randn(1000, 7), columns=self.features)
            df['deviation_pct'] = df['stock_flow'] * 0.5 + df['machine_speed'] * 0.3 + np.random.randn(1000) * 0.1
        else:
            df = pd.read_csv(csv_path)
            
        self.correlations = find_lagged_correlations(df, target='deviation_pct')
        
        df = df.dropna()
        X = df[self.features]
        y = df['deviation_pct']
        
        X_train, X_test, y_train, y_test = train_test_split(X, y, test_size=0.2, random_state=42)
        
        self.model = xgb.XGBRegressor(
            n_estimators=100, 
            learning_rate=0.1, 
            max_depth=5,
            random_state=42
        )
        self.model.fit(X_train, y_train)
        
        self.explainer = shap.TreeExplainer(self.model)
        
        os.makedirs(os.path.dirname(self.model_path), exist_ok=True)
        joblib.dump(self.model, self.model_path)
        print(f"Model saved to {self.model_path}")
        
    def load(self):
        if os.path.exists(self.model_path):
            self.model = joblib.load(self.model_path)
            self.explainer = shap.TreeExplainer(self.model)
        else:
            raise FileNotFoundError(f"Model file {self.model_path} not found.")

    def explain(self, feature_dict):
        if self.model is None or self.explainer is None:
            self.load()
            
        df_input = pd.DataFrame([feature_dict])[self.features]
        shap_values = self.explainer.shap_values(df_input)
        
        # Get feature importance for this prediction
        feature_importance = pd.DataFrame({
            'feature': self.features,
            'shap_value': shap_values[0]
        })
        
        feature_importance['abs_shap'] = feature_importance['shap_value'].abs()
        feature_importance = feature_importance.sort_values(by='abs_shap', ascending=False)
        
        top_5 = []
        for _, row in feature_importance.head(5).iterrows():
            direction = "positive" if row['shap_value'] > 0 else "negative"
            top_5.append({
                'feature': row['feature'],
                'contribution': float(row['shap_value']),
                'direction': direction
            })
            
        return top_5

    def get_correlations(self):
        return self.correlations

    def get_setpoint_recommendation(self, current_state, target_bw):
        # A simple heuristic-based recommendation using SHAP directions
        if self.model is None or self.explainer is None:
            self.load()
            
        df_input = pd.DataFrame([current_state])[self.features]
        current_pred_dev = self.model.predict(df_input)[0]
        
        shap_vals = self.explain(current_state)
        
        recommendations = {}
        
        # If deviation is high, recommend adjusting the most impactful features
        if abs(current_pred_dev) > 1.0:
            for top_feat in shap_vals[:3]:
                feat_name = top_feat['feature']
                # If feature increases deviation (positive), decrease setpoint; else increase
                factor = -1 if top_feat['direction'] == 'positive' else 1
                
                # Propose a delta proportional to contribution (simplified)
                delta = factor * abs(top_feat['contribution']) * 0.1 * current_state.get(feat_name, 100)
                recommendations[f"delta_{feat_name}"] = float(delta)
                
        return recommendations

if __name__ == '__main__':
    data_file = r"d:\Crypto_project\GradeGuard\backend\data\events_timeseries.csv"
    model_file = r"d:\Crypto_project\GradeGuard\backend\ml\xgb_model.pkl"
    
    explainer = Explainer(model_path=model_file)
    explainer.train(data_file)
    print("Correlations discovered:")
    print(explainer.get_correlations())
