"""
VIL SNOC Portal Automatic Folder Watcher & Data Synchronizer
Watches ~/Downloads and project folder for any newly exported SNOC reports (*.xlsx, *.csv)
and automatically updates data.json and the live dashboard without manual uploads.
"""

import os
import time
import glob
import json
import shutil
import pandas as pd
from datetime import datetime

WATCH_DIRS = [
    os.path.expanduser('~/Downloads'),
    '/Users/dhruvmehta/Desktop/mansha'
]

OUTPUT_JSON = '/Users/dhruvmehta/Desktop/mansha/data.json'
OUTPUT_JS = '/Users/dhruvmehta/Desktop/mansha/src/js/default-data.js'

def process_file(filepath):
    print(f"\n[AUTO-SYNC] Detected updated SNOC report: {os.path.basename(filepath)}")
    try:
        if filepath.endswith('.xlsx') or filepath.endswith('.xls'):
            df = pd.read_excel(filepath)
        elif filepath.endswith('.csv'):
            df = pd.read_csv(filepath)
        else:
            return False

        # Fill NaNs
        df = df.fillna({
            'A-Network': 'Unknown',
            'A-Circle': 'RAJ',
            'A-Layer': 'Unknown',
            'NEDOMAIN(Corrected)': 'Unknown',
            'Node Type': 'Router',
            'A-Router': 'Unknown',
            'A-Interface': 'Unknown',
            'A-Description': '',
            'Layer': 'Unknown',
            'Capacity': 0
        })

        records = df.to_dict(orient='records')
        
        # Write to data.json
        with open(OUTPUT_JSON, 'w') as f:
            json.dump(records, f, indent=2)
            
        # Write to default-data.js
        with open(OUTPUT_JS, 'w') as f:
            f.write('export const DEFAULT_NETWORK_DATA = ' + json.dumps(records, indent=2) + ';\n')

        print(f"[AUTO-SYNC] Successfully synced {len(records)} link vectors to live dashboard at {datetime.now().strftime('%H:%M:%S')}")
        return True
    except Exception as e:
        print(f"[AUTO-SYNC] Error processing {filepath}: {e}")
        return False

def watch():
    print("=" * 65)
    print("🚀 VIL SNOC PORTAL AUTO-SYNC DAEMON RUNNING")
    print(f"Watching Downloads directory: {WATCH_DIRS[0]}")
    print("Any file downloaded from snoc-unifieddashboard.vodafoneidea.com")
    print("will be automatically parsed and synced into your dashboard!")
    print("=" * 65)

    last_seen_mtimes = {}

    while True:
        try:
            for watch_dir in WATCH_DIRS:
                if not os.path.exists(watch_dir):
                    continue
                
                # Check for excel and csv files matching SNOC exports
                pattern_xlsx = os.path.join(watch_dir, "*.xlsx")
                pattern_csv = os.path.join(watch_dir, "*.csv")
                files = glob.glob(pattern_xlsx) + glob.glob(pattern_csv)

                for f in files:
                    # Ignore temp excel files
                    if os.path.basename(f).startswith('~$'):
                        continue
                    
                    mtime = os.path.getmtime(f)
                    if f not in last_seen_mtimes:
                        last_seen_mtimes[f] = mtime
                    elif mtime > last_seen_mtimes[f]:
                        last_seen_mtimes[f] = mtime
                        process_file(f)
                        
            time.sleep(2)
        except KeyboardInterrupt:
            print("\nAuto-sync daemon stopped.")
            break
        except Exception as e:
            time.sleep(2)

if __name__ == '__main__':
    watch()
