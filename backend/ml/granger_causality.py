import pandas as pd
import numpy as np
import json
import logging
from typing import List, Dict, Tuple, Any

try:
    from statsmodels.tsa.stattools import grangercausalitytests
    STATSMODELS_AVAILABLE = True
except ImportError:
    STATSMODELS_AVAILABLE = False

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

KNOWN_RELATIONSHIPS = [
    ('stock_flow', 'basis_weight'),
    ('stock_flow', 'basis_weight_actual'),
    ('filler_flow', 'ash'),
    ('steam_pressure', 'moisture')
]

TARGET_PAIRS = [
    ('stock_flow', 'basis_weight_actual'),
    ('filler_flow', 'basis_weight_actual'),
    ('steam_pressure', 'moisture'),
    ('steam_pressure', 'basis_weight_actual'),
    ('machine_speed', 'basis_weight_actual'),
    ('moisture', 'basis_weight_actual'),
    ('ash', 'basis_weight_actual'),
    ('filler_flow', 'ash'),
    ('caliper', 'basis_weight_actual')
]

class GrangerCausalityEngine:
    def __init__(self, csv_path: str):
        self.csv_path = csv_path
        try:
            self.df = pd.read_csv(csv_path)
            for col in self.df.columns:
                if self.df[col].dtype == 'object':
                    try:
                        self.df[col] = pd.to_numeric(self.df[col], errors='coerce')
                    except Exception:
                        pass
            # Forward fill then fill na with 0
            self.df.ffill(inplace=True)
            self.df.fillna(0, inplace=True)
        except Exception as e:
            logger.error(f"Failed to load {csv_path}: {e}")
            self.df = pd.DataFrame()

    def _test_granger(self, cause_series: pd.Series, effect_series: pd.Series, max_lag: int) -> Dict[str, Any]:
        """
        Test if cause_series Granger-causes effect_series.
        """
        if len(cause_series) != len(effect_series) or len(cause_series) <= max_lag + 1:
            return {'f_stat': 0.0, 'p_value': 1.0, 'significant': False, 'best_lag': 0, 'direction': 'none'}

        if cause_series.nunique() <= 1 or effect_series.nunique() <= 1:
            return {'f_stat': 0.0, 'p_value': 1.0, 'significant': False, 'best_lag': 0, 'direction': 'none'}

        data = np.column_stack((effect_series.values, cause_series.values))
        
        if STATSMODELS_AVAILABLE:
            try:
                gc_res = grangercausalitytests(data, maxlag=max_lag, verbose=False)
                best_f = 0.0
                best_p = 1.0
                best_lag = 0
                for lag, test_res in gc_res.items():
                    f_stat = test_res[0]['ssr_ftest'][0]
                    p_val = test_res[0]['ssr_ftest'][1]
                    if p_val < best_p:
                        best_p = p_val
                        best_f = f_stat
                        best_lag = lag
                
                # Check direction (positive/negative correlation at best lag)
                corr = pd.Series(cause_series.values).corr(pd.Series(effect_series.shift(-best_lag).values))
                direction = 'positive' if pd.notna(corr) and corr > 0 else 'negative'
                
                return {
                    'f_stat': float(best_f),
                    'p_value': float(best_p),
                    'significant': best_p < 0.05,
                    'best_lag': best_lag,
                    'direction': direction
                }
            except Exception as e:
                logger.warning(f"statsmodels granger test failed: {e}")
                
        # Fallback to simple lagged correlation
        return self._simple_lag_test(cause_series, effect_series, max_lag)

    def _simple_lag_test(self, cause_series: pd.Series, effect_series: pd.Series, max_lag: int) -> Dict[str, Any]:
        best_corr = 0.0
        best_lag = 0
        
        for lag in range(1, max_lag + 1):
            shifted_effect = pd.Series(effect_series.shift(-lag).values)
            corr = pd.Series(cause_series.values).corr(shifted_effect)
            if pd.notna(corr) and abs(corr) > abs(best_corr):
                best_corr = corr
                best_lag = lag
                
        p_val = 1.0 - abs(best_corr)
        f_stat = abs(best_corr) * 100
        
        return {
            'f_stat': float(f_stat),
            'p_value': float(p_val),
            'significant': p_val < 0.05,
            'best_lag': best_lag,
            'direction': 'positive' if best_corr > 0 else 'negative'
        }

    def run_all_causality_tests(self, max_lag: int = 5) -> Dict[Tuple[str, str], Dict[str, Any]]:
        results = {}
        if self.df.empty:
            return results
            
        for cause, effect in TARGET_PAIRS:
            if cause in self.df.columns and effect in self.df.columns:
                res = self._test_granger(self.df[cause], self.df[effect], max_lag)
                results[(cause, effect)] = res
        return results

    def discover_causal_graph(self) -> List[Dict[str, Any]]:
        graph = []
        results = self.run_all_causality_tests()
        
        for (cause, effect), metrics in results.items():
            if not metrics['significant']:
                continue
                
            f_stat = metrics['f_stat']
            if f_stat > 20:
                strength = 'strong'
            elif f_stat > 10:
                strength = 'moderate'
            else:
                strength = 'weak'
                
            is_known = (cause, effect) in KNOWN_RELATIONSHIPS or (cause, effect.replace('_actual', '')) in KNOWN_RELATIONSHIPS
            is_new = not is_known and metrics['best_lag'] > 1
            
            graph.append({
                'cause': cause,
                'effect': effect,
                'lag_minutes': metrics['best_lag'],
                'f_stat': f_stat,
                'p_value': metrics['p_value'],
                'is_new_discovery': is_new,
                'strength': strength,
                'direction': metrics['direction']
            })
            
        return sorted(graph, key=lambda x: x['f_stat'], reverse=True)

    def get_causal_graph_json(self) -> Dict[str, Any]:
        graph = self.discover_causal_graph()
        nodes = set()
        links = []
        for edge in graph:
            nodes.add(edge['cause'])
            nodes.add(edge['effect'])
            links.append(edge)
            
        return {
            'nodes': [{'id': n, 'label': n} for n in nodes],
            'links': links
        }

    def get_key_insight_text(self) -> str:
        graph = self.discover_causal_graph()
        new_discoveries = [edge for edge in graph if edge['is_new_discovery']]
        
        if new_discoveries:
            top_discovery = new_discoveries[0]
            cause = top_discovery['cause']
            effect = top_discovery['effect']
            lag = top_discovery['lag_minutes']
            f_stat = top_discovery['f_stat']
            p_val = top_discovery['p_value']
            return f"NEW: {cause} causes {effect} changes with {lag}-minute lag (F={f_stat:.1f}, p<{p_val:.3f}). This relationship is not in current recipe documentation."
        elif graph:
            top = graph[0]
            return f"Key driver: {top['cause']} strongly influences {top['effect']} (F={top['f_stat']:.1f})."
        
        return "No significant causal relationships discovered."

def find_lagged_causal_patterns(df: pd.DataFrame, vars_list: List[str], target: str = 'basis_weight_actual', max_lag: int = 8) -> List[Dict[str, Any]]:
    """
    Fallback method using pandas rolling correlation + lag correlation if statsmodels not available.
    """
    patterns = []
    if target not in df.columns:
        return patterns
        
    for var in vars_list:
        if var not in df.columns or var == target:
            continue
            
        best_corr = 0.0
        best_lag = 0
        
        for lag in range(1, max_lag + 1):
            shifted_target = df[target].shift(-lag)
            corr = df[var].corr(shifted_target)
            
            if pd.notna(corr) and abs(corr) > abs(best_corr):
                best_corr = corr
                best_lag = lag
                
        if abs(best_corr) > 0.3:
            patterns.append({
                'cause': var,
                'effect': target,
                'lag_minutes': best_lag,
                'strength': abs(best_corr),
                'direction': 'positive' if best_corr > 0 else 'negative'
            })
            
    return sorted(patterns, key=lambda x: x['strength'], reverse=True)

if __name__ == '__main__':
    print("Generating dummy data for testing...")
    np.random.seed(42)
    n = 1000
    
    steam_pressure = np.cumsum(np.random.randn(n))
    stock_flow = np.cumsum(np.random.randn(n))
    filler_flow = np.cumsum(np.random.randn(n))
    machine_speed = np.cumsum(np.random.randn(n))
    
    basis_weight_actual = np.roll(steam_pressure, 3) * 0.5 + np.roll(stock_flow, 1) * 0.8 + np.random.randn(n) * 0.1
    ash = np.roll(filler_flow, 2) * 0.6 + np.random.randn(n) * 0.2
    moisture = steam_pressure * -0.4 + np.random.randn(n) * 0.1
    caliper = basis_weight_actual * 0.3 + np.random.randn(n) * 0.1
    
    df = pd.DataFrame({
        'steam_pressure': steam_pressure,
        'stock_flow': stock_flow,
        'filler_flow': filler_flow,
        'machine_speed': machine_speed,
        'basis_weight_actual': basis_weight_actual,
        'ash': ash,
        'moisture': moisture,
        'caliper': caliper
    })
    
    dummy_csv = "dummy_events_timeseries.csv"
    df.to_csv(dummy_csv, index=False)
    
    print("Running Granger Causality Engine...")
    engine = GrangerCausalityEngine(dummy_csv)
    
    graph = engine.discover_causal_graph()
    print("\nDiscovered Causal Graph:")
    for edge in graph:
        print(edge)
        
    print("\nKey Insight:")
    print(engine.get_key_insight_text())
    
    print("\nFallback simple lagged patterns:")
    vars_list = ['steam_pressure', 'stock_flow', 'filler_flow', 'machine_speed', 'moisture', 'ash', 'caliper']
    patterns = find_lagged_causal_patterns(df, vars_list, 'basis_weight_actual')
    for p in patterns:
        print(p)
        
    import os
    os.remove(dummy_csv)
