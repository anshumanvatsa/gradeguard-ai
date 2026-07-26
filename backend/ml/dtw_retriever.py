import sqlite3
import numpy as np
import json
from datetime import datetime

class GradeChangeDTWRetriever:
    def __init__(self, db_path):
        self.db_path = db_path
        self.embeddings = {}  # {event_id: feature_vector}
        self.events_metadata = {}
        
    def _extract_feature_vector(self, event_id):
        # We assume the database has a timeseries table
        # Extract 8 process vars over 60 timesteps
        # Process vars: stock_flow, filler_flow, steam_pressure, machine_speed, moisture, ash, caliper, basis_weight_actual
        conn = sqlite3.connect(self.db_path)
        conn.row_factory = sqlite3.Row
        cursor = conn.cursor()
        
        try:
            cursor.execute("""
                SELECT stock_flow, filler_flow, steam_pressure, machine_speed, 
                       moisture, ash, caliper, basis_weight_actual
                FROM timeseries
                WHERE event_id = ?
                ORDER BY timestamp ASC
                LIMIT 60
            """, (event_id,))
            rows = cursor.fetchall()
            
            if not rows:
                return np.zeros((60, 8))
                
            features = np.array([
                [r['stock_flow'], r['filler_flow'], r['steam_pressure'], r['machine_speed'],
                 r['moisture'], r['ash'], r['caliper'], r['basis_weight_actual']]
                for r in rows
            ])
            
            # Pad if less than 60
            if features.shape[0] < 60:
                pad_length = 60 - features.shape[0]
                features = np.pad(features, ((0, pad_length), (0, 0)), mode='edge')
                
            return features
        except sqlite3.Error:
            # Fallback for testing/missing tables
            return np.zeros((60, 8))
        finally:
            conn.close()

    def _compute_dtw_distance(self, seq1, seq2):
        n, m = len(seq1), len(seq2)
        dtw_matrix = np.full((n + 1, m + 1), float('inf'))
        dtw_matrix[0, 0] = 0
        
        for i in range(1, n + 1):
            for j in range(1, m + 1):
                cost = np.linalg.norm(seq1[i-1] - seq2[j-1])
                dtw_matrix[i, j] = cost + min(
                    dtw_matrix[i-1, j],    # insertion
                    dtw_matrix[i, j-1],    # deletion
                    dtw_matrix[i-1, j-1]   # match
                )
                
        return dtw_matrix[n, m]

    def precompute_embeddings(self):
        conn = sqlite3.connect(self.db_path)
        conn.row_factory = sqlite3.Row
        cursor = conn.cursor()
        
        try:
            cursor.execute("SELECT id, grade_from, grade_to, outcome, operator_action, stabilization_time, max_deviation, what_worked, date FROM events")
            events = cursor.fetchall()
            
            for event in events:
                event_id = event['id']
                self.events_metadata[event_id] = dict(event)
                self.embeddings[event_id] = self._extract_feature_vector(event_id)
        except sqlite3.Error:
            pass
        finally:
            conn.close()

    def find_similar_events(self, current_trajectory, grade_from, grade_to, top_k=3):
        # Convert current_trajectory to feature vector
        # trajectory is list of dicts with same schema
        features_list = []
        for t in current_trajectory[:60]:
            features_list.append([
                t.get('stock_flow', 0), t.get('filler_flow', 0), t.get('steam_pressure', 0), 
                t.get('machine_speed', 0), t.get('moisture', 0), t.get('ash', 0), 
                t.get('caliper', 0), t.get('basis_weight_actual', 0)
            ])
            
        current_seq = np.array(features_list)
        if current_seq.shape[0] < 60 and current_seq.shape[0] > 0:
            pad_length = 60 - current_seq.shape[0]
            current_seq = np.pad(current_seq, ((0, pad_length), (0, 0)), mode='edge')
        elif current_seq.shape[0] == 0:
            current_seq = np.zeros((60, 8))
            
        # Normalize current sequence
        std_curr = np.std(current_seq, axis=0)
        std_curr[std_curr == 0] = 1
        current_seq_norm = (current_seq - np.mean(current_seq, axis=0)) / std_curr

        results = []
        for event_id, metadata in self.events_metadata.items():
            if metadata.get('grade_from') == grade_from and metadata.get('grade_to') == grade_to:
                hist_seq = self.embeddings.get(event_id, np.zeros((60, 8)))
                
                # Normalize historical sequence
                std_hist = np.std(hist_seq, axis=0)
                std_hist[std_hist == 0] = 1
                hist_seq_norm = (hist_seq - np.mean(hist_seq, axis=0)) / std_hist
                
                dist = self._compute_dtw_distance(current_seq_norm, hist_seq_norm)
                
                # Convert distance to similarity score (0-1)
                # Using exponential decay
                similarity = np.exp(-dist / 100.0) 
                
                results.append({
                    'event_id': event_id,
                    'similarity_score': float(similarity),
                    'outcome': metadata.get('outcome', 'unknown'),
                    'operator_action': metadata.get('operator_action', 'none'),
                    'stabilization_time': metadata.get('stabilization_time', 0),
                    'max_deviation': metadata.get('max_deviation', 0.0),
                    'what_worked': metadata.get('what_worked', ''),
                    'date': metadata.get('date', ''),
                    'match_percentage': float(similarity * 100)
                })
                
        results.sort(key=lambda x: x['similarity_score'], reverse=True)
        return results[:top_k]

    def generate_rag_recommendation(self, current_trajectory, grade_from, grade_to):
        similar_events = self.find_similar_events(current_trajectory, grade_from, grade_to)
        
        if not similar_events:
            return {
                'action': 'none',
                'confidence': 0.0,
                'source_citation': 'No similar historical events found.',
                'estimated_stabilization': 0,
                'similar_events': []
            }
            
        best_match = similar_events[0]
        action = best_match['operator_action']
        date_str = best_match['date']
        match_pct = int(best_match['match_percentage'])
        stab_time = best_match['stabilization_time']
        event_id = best_match['event_id']
        
        citation = f"Based on Grade Change {event_id} ({grade_from}→{grade_to}, {date_str}): Similar transition stabilized in {stab_time} minutes after {action}. {match_pct}% trajectory match."
        
        return {
            'action': action,
            'confidence': best_match['similarity_score'],
            'source_citation': citation,
            'estimated_stabilization': stab_time,
            'similar_events': similar_events
        }

if __name__ == '__main__':
    # Test block
    retriever = GradeChangeDTWRetriever('dummy.db')
    # Mock data for testing
    retriever.events_metadata = {
        'GC_0047': {
            'grade_from': 'A1', 'grade_to': 'B2', 'outcome': 'success',
            'operator_action': 'reduce_steam_pressure', 'stabilization_time': 14,
            'max_deviation': 2.5, 'what_worked': 'Reduced steam early',
            'date': 'Mar 2023'
        }
    }
    retriever.embeddings['GC_0047'] = np.random.rand(60, 8)
    
    mock_traj = [{'stock_flow': 100, 'steam_pressure': 50} for _ in range(10)]
    
    rag_rec = retriever.generate_rag_recommendation(mock_traj, 'A1', 'B2')
    print("RAG Recommendation:")
    print(json.dumps(rag_rec, indent=2))
