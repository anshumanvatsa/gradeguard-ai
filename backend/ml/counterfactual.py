import sys
import os
import copy
import json
import numpy as np
import joblib
import xgboost as xgb

# Add backend directory to sys.path to import recipes
backend_dir = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
if backend_dir not in sys.path:
    sys.path.append(backend_dir)

try:
    from data.recipes import RECIPES
except ImportError:
    # Dummy fallback if recipes not found
    RECIPES = {}

OPERATOR_ACTIONS = {
    'reduce_stock_flow': {'stock_flow': -0.05},
    'increase_stock_flow': {'stock_flow': 0.05},
    'reduce_steam_pressure': {'steam_pressure': -0.05},
    'increase_steam_pressure': {'steam_pressure': 0.05},
    'reduce_machine_speed': {'machine_speed': -0.05},
    'increase_machine_speed': {'machine_speed': 0.05},
    'reduce_filler_flow': {'filler_flow': -0.05},
    'increase_filler_flow': {'filler_flow': 0.05},
}

class RecipeConstraintValidator:
    def validate(self, action_dict, current_state, grade_to):
        if grade_to not in RECIPES:
            return {'valid': True, 'violations': []}
        
        recipe = RECIPES[grade_to]
        violations = []
        valid = True
        
        for var, pct_change in action_dict.items():
            if var in current_state and var in recipe:
                new_val = current_state[var] * (1.0 + pct_change)
                min_val = recipe[var].get('min', -float('inf'))
                max_val = recipe[var].get('max', float('inf'))
                
                if new_val < min_val:
                    valid = False
                    violations.append(f"{var} ({new_val:.2f}) below recipe min ({min_val})")
                elif new_val > max_val:
                    valid = False
                    violations.append(f"{var} ({new_val:.2f}) above recipe max ({max_val})")
                    
        return {'valid': valid, 'violations': violations}


class CounterfactualEngine:
    def __init__(self, xgb_model_path, scaler_path):
        self.xgb_model_path = xgb_model_path
        self.scaler_path = scaler_path
        
        # Load models if they exist
        try:
            self.model = xgb.XGBRegressor()
            self.model.load_model(xgb_model_path)
        except Exception:
            self.model = None
            
        try:
            self.scaler = joblib.load(scaler_path)
        except Exception:
            self.scaler = None
            
        self.validator = RecipeConstraintValidator()

    def simulate_future(self, current_state_dict, action=None, n_steps=15):
        state = copy.deepcopy(current_state_dict)
        
        # Apply action immediately
        if action:
            for var, pct_change in action.items():
                if var in state:
                    state[var] = state[var] * (1.0 + pct_change)
                    
        trajectory = []
        target_bw = state.get('basis_weight_setpoint', 0)
        
        # Physics simulation setup
        bw_history = [state.get('basis_weight_actual', target_bw)] * 3 # for 3-minute lag
        stock_flow_history = [state.get('stock_flow', 100)] * 3
        
        for step in range(n_steps):
            # Physics-based propagation
            # Basis weight follows stock_flow with 3-minute lag (KEY INSIGHT)
            delayed_stock_flow = stock_flow_history.pop(0)
            current_stock_flow = state.get('stock_flow', 100)
            stock_flow_history.append(current_stock_flow)
            
            # Steam pressure affects moisture which affects basis weight
            steam_pressure = state.get('steam_pressure', 50)
            moisture = state.get('moisture', 5)
            
            # Simulated new basis weight calculation based on physics principles
            base_bw = delayed_stock_flow * 0.8 + steam_pressure * 0.1 + moisture * 0.1
            
            # In a real scenario, use self.model to predict. Here we blend physics + model
            features = np.array([[
                state.get('stock_flow', 0),
                state.get('filler_flow', 0),
                state.get('steam_pressure', 0),
                state.get('machine_speed', 0),
                state.get('moisture', 0),
                state.get('ash', 0),
                state.get('caliper', 0),
                state.get('basis_weight_actual', 0)
            ]])
            
            try:
                if self.model and self.scaler:
                    scaled_features = self.scaler.transform(features)
                    predicted_bw = float(self.model.predict(scaled_features)[0])
                else:
                    # Fallback to pure physics heuristic if model not loaded
                    predicted_bw = base_bw
            except Exception:
                predicted_bw = base_bw
                
            bw_history.append(predicted_bw)
            current_bw = bw_history.pop(0)
            
            # Update state for next step
            state['basis_weight_actual'] = current_bw
            
            # Calculate metrics
            deviation = current_bw - target_bw
            deviation_pct = (deviation / target_bw * 100) if target_bw != 0 else 0
            is_off_spec = abs(deviation_pct) > 2.0  # Assumed 2% threshold
            
            trajectory.append({
                'step': step,
                'bw_predicted': float(current_bw),
                'deviation_pct': float(deviation_pct),
                'is_off_spec': is_off_spec,
                'risk_score': float(min(100, abs(deviation_pct) * 10))
            })
            
        return trajectory

    def _pick_best_actions(self, current_state_dict):
        evaluated_actions = []
        grade_to = current_state_dict.get('grade_to', '')
        
        for action_name, action_dict in OPERATOR_ACTIONS.items():
            val_result = self.validator.validate(action_dict, current_state_dict, grade_to)
            if not val_result['valid']:
                # Action violates recipe constraints
                continue
                
            trajectory = self.simulate_future(current_state_dict, action=action_dict)
            
            # Calculate stabilization time (first step where deviation is < 2% and stays < 2%)
            stab_min = 15
            for i in range(len(trajectory)):
                if all(not t['is_off_spec'] for t in trajectory[i:]):
                    stab_min = i
                    break
                    
            avg_deviation = np.mean([abs(t['deviation_pct']) for t in trajectory])
            
            evaluated_actions.append({
                'action_name': action_name,
                'action': action_dict,
                'trajectory': trajectory,
                'estimated_stabilization_min': stab_min,
                'avg_deviation': avg_deviation,
                'confidence': max(0.0, 1.0 - (avg_deviation / 10.0))
            })
            
        # Sort by stabilization time, then by average deviation
        evaluated_actions.sort(key=lambda x: (x['estimated_stabilization_min'], x['avg_deviation']))
        return evaluated_actions[:2]

    def generate_three_futures(self, current_state_dict):
        # Future A: Do nothing
        do_nothing_traj = self.simulate_future(current_state_dict, action=None)
        
        worst_case_deviation = max(abs(t['deviation_pct']) for t in do_nothing_traj)
        do_nothing_stab_min = 15
        for i in range(len(do_nothing_traj)):
            if all(not t['is_off_spec'] for t in do_nothing_traj[i:]):
                do_nothing_stab_min = i
                break
                
        # Futures B & C
        best_actions = self._pick_best_actions(current_state_dict)
        
        if len(best_actions) > 0:
            recommended = best_actions[0]
            del recommended['avg_deviation']
        else:
            recommended = None
            
        if len(best_actions) > 1:
            alternative = best_actions[1]
            del alternative['avg_deviation']
        else:
            alternative = None
            
        savings_minutes = 0
        if recommended:
            savings_minutes = max(0, do_nothing_stab_min - recommended['estimated_stabilization_min'])
            
        return {
            'do_nothing': do_nothing_traj,
            'recommended': recommended,
            'alternative': alternative,
            'worst_case_deviation': float(worst_case_deviation),
            'savings_minutes': int(savings_minutes)
        }

if __name__ == '__main__':
    # Test block
    test_state = {
        'stock_flow': 105.0,
        'filler_flow': 20.0,
        'steam_pressure': 55.0,
        'machine_speed': 800.0,
        'moisture': 5.2,
        'ash': 12.0,
        'caliper': 3.1,
        'basis_weight_actual': 42.5,
        'basis_weight_setpoint': 40.0,
        'grade_from': 'Grade_A',
        'grade_to': 'Grade_B',
        'current_step': 0
    }
    
    engine = CounterfactualEngine('dummy_model.xgb', 'dummy_scaler.pkl')
    futures = engine.generate_three_futures(test_state)
    
    print("Generated Futures:")
    print(json.dumps(futures, indent=2))
