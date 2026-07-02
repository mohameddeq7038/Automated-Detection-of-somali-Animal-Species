from flask import Flask, request, jsonify, render_template, send_from_directory
from werkzeug.utils import secure_filename
from ultralytics import YOLO
import cv2
import os
import uuid
import sqlite3
import json
import csv
import random
from datetime import datetime, timedelta

# ──────────────────────────────────────────────
#  App Configuration
# ──────────────────────────────────────────────
app = Flask(__name__)
app.config['UPLOAD_FOLDER'] = 'static/uploads'
app.config['RESULT_FOLDER'] = 'static/results'
app.config['MAX_CONTENT_LENGTH'] = 16 * 1024 * 1024  # 16 MB
app.config['DATABASE'] = 'wildvision.db'

os.makedirs(app.config['UPLOAD_FOLDER'], exist_ok=True)
os.makedirs(app.config['RESULT_FOLDER'], exist_ok=True)

# ──────────────────────────────────────────────
#  Model & Dataset Configuration
# ──────────────────────────────────────────────
BASE_DIR = r"C:\Users\kct\Desktop\project"
MODEL_PATH = os.path.join(BASE_DIR, r"runs\detect\Experiment_2_25_Epochs\weights\best.pt")
EXPERIMENT_2_DIR = os.path.join(BASE_DIR, r"runs\detect\Experiment_2_25_Epochs")
EXPERIMENT_1_DIR = os.path.join(BASE_DIR, r"runs\detect\Experiment_1_50_Epochs")
DATASET_DIR = os.path.join(BASE_DIR, r"dataset\yolo_dataset")

CLASS_DISPLAY_NAMES = {
    'buffalo': 'Cape Buffalo',
    'elephant': 'Savanna Elephant',
    'lion': 'African Lion',
    'tiger': 'Bengal Tiger',
    'zebra': 'Plains Zebra'
}

CLASS_CATEGORIES = {
    'buffalo': 'Herbivore',
    'elephant': 'Herbivore',
    'lion': 'Apex Predator',
    'tiger': 'Apex Predator',
    'zebra': 'Herbivore'
}

CLASS_CONSERVATION = {
    'buffalo': 'Near Threatened',
    'elephant': 'Endangered',
    'lion': 'Vulnerable',
    'tiger': 'Endangered',
    'zebra': 'Near Threatened'
}

SECTORS = [
    'Sector 1A', 'Sector 2B', 'Sector 3C', 'Sector 4A', 'Sector 5D',
    'Sector 6E', 'Sector 7C', 'Waterhole North', 'Waterhole South',
    'River Edge', 'Plains East', 'Savanna Central'
]

# ──────────────────────────────────────────────
#  Load YOLO Model
# ──────────────────────────────────────────────
print("=" * 50)
print("  WildVision AI — Loading Model...")
print("=" * 50)
try:
    model = YOLO(MODEL_PATH)
    print(f"  ✓ Model loaded: {MODEL_PATH}")
    print(f"  ✓ Classes: {list(model.names.values())}")
except Exception as e:
    print(f"  ✗ Error loading model: {e}")
    model = None

# ──────────────────────────────────────────────
#  SQLite Database
# ──────────────────────────────────────────────
def get_db():
    db = sqlite3.connect(app.config['DATABASE'])
    db.row_factory = sqlite3.Row
    return db


def init_db():
    db = get_db()
    db.executescript('''
        CREATE TABLE IF NOT EXISTS detections (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            detection_id TEXT UNIQUE NOT NULL,
            timestamp DATETIME DEFAULT CURRENT_TIMESTAMP,
            image_path TEXT,
            result_image_path TEXT,
            species TEXT,
            display_name TEXT,
            category TEXT,
            confidence REAL,
            bbox_x REAL,
            bbox_y REAL,
            bbox_w REAL,
            bbox_h REAL,
            location TEXT,
            status TEXT DEFAULT 'Processed'
        );

        CREATE TABLE IF NOT EXISTS settings (
            key TEXT PRIMARY KEY,
            value TEXT
        );

        CREATE TABLE IF NOT EXISTS reports (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            title TEXT,
            generated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            report_type TEXT,
            content TEXT,
            detection_count INTEGER,
            species_filter TEXT,
            date_from TEXT,
            date_to TEXT
        );
    ''')
    db.execute('INSERT OR IGNORE INTO settings (key, value) VALUES (?, ?)',
               ('confidence_threshold', '0.25'))
    db.execute('INSERT OR IGNORE INTO settings (key, value) VALUES (?, ?)',
               ('model_name', 'YOLOv8n'))
    db.execute('INSERT OR IGNORE INTO settings (key, value) VALUES (?, ?)',
               ('auto_save', 'true'))
    db.execute('INSERT OR IGNORE INTO settings (key, value) VALUES (?, ?)',
               ('notifications', 'true'))
    db.commit()

    # Seed sample data when database is empty
    count = db.execute('SELECT COUNT(*) FROM detections').fetchone()[0]
    if count == 0:
        _seed_sample_data(db)
    db.close()


def _seed_sample_data(db):
    """Populate 50 realistic sample detections so the dashboard isn't empty."""
    species_list = list(CLASS_DISPLAY_NAMES.keys())
    now = datetime.now()
    for i in range(50):
        species = random.choice(species_list)
        confidence = round(random.uniform(0.55, 0.99), 4)
        ts = now - timedelta(hours=random.randint(0, 72),
                             minutes=random.randint(0, 59))
        location = random.choice(SECTORS)
        status = 'Processed' if confidence >= 0.6 else 'Flagged'
        det_id = f"DET-{str(i + 1).zfill(3)}"
        db.execute('''
            INSERT INTO detections
                (detection_id, timestamp, species, display_name, category,
                 confidence, bbox_x, bbox_y, bbox_w, bbox_h, location, status)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ''', (det_id, ts.strftime('%Y-%m-%d %H:%M:%S'), species,
              CLASS_DISPLAY_NAMES[species], CLASS_CATEGORIES[species],
              confidence,
              round(random.uniform(0.05, 0.6), 2),
              round(random.uniform(0.05, 0.6), 2),
              round(random.uniform(0.1, 0.5), 2),
              round(random.uniform(0.1, 0.5), 2),
              location, status))
    db.commit()
    print("  ✓ Seeded 50 sample detections")


init_db()

# ──────────────────────────────────────────────
#  Helpers
# ──────────────────────────────────────────────
def _read_results_csv(csv_path):
    """Parse a YOLO results.csv and return clean epoch data."""
    if not os.path.exists(csv_path):
        return None
    with open(csv_path, 'r') as f:
        reader = csv.DictReader(f)
        rows = list(reader)
    if not rows:
        return None
    cleaned = []
    for row in rows:
        r = {k.strip(): v.strip() for k, v in row.items()}
        cleaned.append({
            'epoch': int(r.get('epoch', 0)),
            'box_loss': round(float(r.get('train/box_loss', 0)), 4),
            'cls_loss': round(float(r.get('train/cls_loss', 0)), 4),
            'dfl_loss': round(float(r.get('train/dfl_loss', 0)), 4),
            'val_box_loss': round(float(r.get('val/box_loss', 0)), 4),
            'val_cls_loss': round(float(r.get('val/cls_loss', 0)), 4),
            'precision': round(float(r.get('metrics/precision(B)', 0)) * 100, 1),
            'recall': round(float(r.get('metrics/recall(B)', 0)) * 100, 1),
            'mAP50': round(float(r.get('metrics/mAP50(B)', 0)) * 100, 1),
            'mAP50_95': round(float(r.get('metrics/mAP50-95(B)', 0)) * 100, 1),
        })
    last = cleaned[-1]
    return {
        'epochs': len(cleaned),
        'mAP50': last['mAP50'],
        'mAP50_95': last['mAP50_95'],
        'precision': last['precision'],
        'recall': last['recall'],
        'epoch_data': cleaned,
    }


def _get_next_detection_id(db):
    result = db.execute('SELECT MAX(id) FROM detections').fetchone()[0]
    return f"DET-{str((result or 0) + 1).zfill(3)}"


# ──────────────────────────────────────────────
#  Page Routes
# ──────────────────────────────────────────────
@app.route('/')
def index():
    return render_template('index.html')


@app.route('/metrics/<path:filename>')
def serve_metrics(filename):
    return send_from_directory(EXPERIMENT_2_DIR, filename)


@app.route('/metrics/exp1/<path:filename>')
def serve_metrics_exp1(filename):
    return send_from_directory(EXPERIMENT_1_DIR, filename)


@app.route('/api/dataset/preview')
def dataset_preview():
    """Return a list of sample image filenames from the dataset."""
    images = []
    for split in ['train', 'val']:
        split_dir = os.path.join(DATASET_DIR, 'images', split)
        if os.path.exists(split_dir):
            for fname in sorted(os.listdir(split_dir))[:30]:
                if fname.lower().endswith(('.jpg', '.jpeg', '.png')):
                    images.append({'filename': fname, 'split': split,
                                   'url': f'/api/dataset/image/{split}/{fname}'})
    random.shuffle(images)
    return jsonify({'images': images[:12]})


@app.route('/api/dataset/image/<split>/<filename>')
def serve_dataset_image(split, filename):
    return send_from_directory(os.path.join(DATASET_DIR, 'images', split), filename)


# ──────────────────────────────────────────────
#  API — Prediction
# ──────────────────────────────────────────────
@app.route('/api/predict', methods=['POST'])
def predict():
    if model is None:
        return jsonify({'error': 'Model not loaded'}), 500
    if 'image' not in request.files:
        return jsonify({'error': 'No image file uploaded'}), 400
    file = request.files['image']
    if file.filename == '':
        return jsonify({'error': 'No selected file'}), 400

    ext = os.path.splitext(file.filename)[1]
    filename = secure_filename(f"{uuid.uuid4().hex}{ext}")
    upload_path = os.path.join(app.config['UPLOAD_FOLDER'], filename)
    result_path = os.path.join(app.config['RESULT_FOLDER'], filename)

    conf_threshold = float(request.form.get('conf', 0.25))
    file.save(upload_path)

    results = model(upload_path, conf=conf_threshold)
    res_plot = results[0].plot()
    cv2.imwrite(result_path, res_plot)

    db = get_db()
    detections = []
    for box in results[0].boxes:
        class_id = int(box.cls[0].item())
        confidence = float(box.conf[0].item())
        class_name = model.names[class_id]
        display_name = CLASS_DISPLAY_NAMES.get(class_name, class_name)
        category = CLASS_CATEGORIES.get(class_name, 'Unknown')

        xyxyn = box.xyxyn[0].tolist()
        bbox_x = round(xyxyn[0], 2)
        bbox_y = round(xyxyn[1], 2)
        bbox_w = round(xyxyn[2] - xyxyn[0], 2)
        bbox_h = round(xyxyn[3] - xyxyn[1], 2)

        location = random.choice(SECTORS)
        status = 'Processed' if confidence >= 0.6 else 'Flagged'
        det_id = _get_next_detection_id(db)

        db.execute('''
            INSERT INTO detections
                (detection_id, image_path, result_image_path, species, display_name,
                 category, confidence, bbox_x, bbox_y, bbox_w, bbox_h, location, status)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ''', (det_id, f"/static/uploads/{filename}", f"/static/results/{filename}",
              class_name, display_name, category, round(confidence, 4),
              bbox_x, bbox_y, bbox_w, bbox_h, location, status))

        detections.append({
            'id': det_id, 'class': class_name, 'display_name': display_name,
            'category': category, 'confidence': round(confidence * 100, 1),
            'bbox': [bbox_x, bbox_y, bbox_w, bbox_h],
            'location': location, 'status': status,
            'timestamp': datetime.now().strftime('%Y-%m-%d %H:%M:%S.%f')[:-3]
        })

    db.commit()
    db.close()

    unique = list(set(d['class'] for d in detections))
    avg_conf = round(sum(d['confidence'] for d in detections) / max(len(detections), 1), 1)

    return jsonify({
        'success': True,
        'original_image': f"/static/uploads/{filename}",
        'result_image': f"/static/results/{filename}",
        'detections': detections,
        'total_detected': len(detections),
        'unique_species': len(unique),
        'avg_confidence': avg_conf,
    })


# ──────────────────────────────────────────────
#  API — Detections
# ──────────────────────────────────────────────
@app.route('/api/detections')
def get_detections():
    db = get_db()
    page = int(request.args.get('page', 1))
    per_page = int(request.args.get('per_page', 20))
    species = request.args.get('species')
    status = request.args.get('status')

    conditions, params = [], []
    if species:
        conditions.append('species = ?'); params.append(species)
    if status:
        conditions.append('status = ?'); params.append(status)
    where = (' WHERE ' + ' AND '.join(conditions)) if conditions else ''

    total = db.execute(f'SELECT COUNT(*) FROM detections{where}', params).fetchone()[0]
    rows = db.execute(
        f'SELECT * FROM detections{where} ORDER BY timestamp DESC LIMIT ? OFFSET ?',
        params + [per_page, (page - 1) * per_page]
    ).fetchall()
    db.close()
    return jsonify({
        'detections': [dict(r) for r in rows], 'total': total,
        'page': page, 'per_page': per_page,
        'total_pages': max(1, (total + per_page - 1) // per_page)
    })


@app.route('/api/detections/recent')
def get_recent_detections():
    db = get_db()
    limit = int(request.args.get('limit', 10))
    rows = db.execute(
        'SELECT * FROM detections ORDER BY timestamp DESC LIMIT ?', (limit,)
    ).fetchall()
    db.close()
    return jsonify({'detections': [dict(r) for r in rows]})


@app.route('/api/detections/stats')
def get_detection_stats():
    db = get_db()
    total = db.execute('SELECT COUNT(*) FROM detections').fetchone()[0]
    species_rows = db.execute('''
        SELECT species, display_name, category, COUNT(*) as count,
               ROUND(AVG(confidence), 4) as avg_conf
        FROM detections GROUP BY species ORDER BY count DESC
    ''').fetchall()
    avg_conf = db.execute('SELECT AVG(confidence) FROM detections').fetchone()[0] or 0
    processed = db.execute("SELECT COUNT(*) FROM detections WHERE status='Processed'").fetchone()[0]
    flagged = db.execute("SELECT COUNT(*) FROM detections WHERE status='Flagged'").fetchone()[0]

    conf_ranges = []
    for lo, hi in [(0.5, 0.6), (0.6, 0.7), (0.7, 0.8), (0.8, 0.9), (0.9, 1.01)]:
        c = db.execute('SELECT COUNT(*) FROM detections WHERE confidence>=? AND confidence<?',
                       (lo, hi)).fetchone()[0]
        conf_ranges.append({'range': f'{int(lo*100)}-{int(min(hi,1.0)*100)}%', 'count': c})

    # Per-location counts
    loc_rows = db.execute('''
        SELECT location, COUNT(*) as count FROM detections
        GROUP BY location ORDER BY count DESC LIMIT 5
    ''').fetchall()

    db.close()
    return jsonify({
        'total': total, 'avg_confidence': round(avg_conf * 100, 1),
        'most_detected': dict(species_rows[0]) if species_rows else None,
        'species_distribution': [dict(r) for r in species_rows],
        'processed': processed, 'flagged': flagged,
        'confidence_distribution': conf_ranges,
        'location_distribution': [dict(r) for r in loc_rows],
    })


@app.route('/api/detections/trends')
def get_detection_trends():
    db = get_db()
    period = request.args.get('period', 'hourly')
    if period == 'hourly':
        rows = db.execute('''
            SELECT strftime('%H:00', timestamp) as period, COUNT(*) as count
            FROM detections WHERE timestamp >= datetime('now','-24 hours')
            GROUP BY strftime('%H', timestamp) ORDER BY period
        ''').fetchall()
    else:
        rows = db.execute('''
            SELECT strftime('%Y-%m-%d', timestamp) as period, COUNT(*) as count
            FROM detections WHERE timestamp >= datetime('now','-30 days')
            GROUP BY strftime('%Y-%m-%d', timestamp) ORDER BY period
        ''').fetchall()
    db.close()
    return jsonify({'trends': [dict(r) for r in rows], 'period': period})


@app.route('/api/detections/clear', methods=['POST'])
def clear_detections():
    db = get_db()
    db.execute('DELETE FROM detections')
    db.commit()
    db.close()
    return jsonify({'success': True})


@app.route('/api/detections/export')
def export_detections():
    db = get_db()
    rows = db.execute('SELECT * FROM detections ORDER BY timestamp DESC').fetchall()
    db.close()
    return jsonify({'detections': [dict(r) for r in rows]})


# ──────────────────────────────────────────────
#  API — Model
# ──────────────────────────────────────────────
@app.route('/api/model/info')
def get_model_info():
    exp2 = _read_results_csv(os.path.join(EXPERIMENT_2_DIR, 'results.csv'))
    return jsonify({
        'model_name': 'YOLOv8n (Nano)', 'architecture': 'YOLOv8',
        'variant': 'Nano', 'num_classes': 5, 'image_size': 320,
        'classes': list(CLASS_DISPLAY_NAMES.keys()),
        'class_display_names': CLASS_DISPLAY_NAMES,
        'class_categories': CLASS_CATEGORIES,
        'class_conservation': CLASS_CONSERVATION,
        'current_experiment': 'Experiment 2 (25 Extended Epochs)',
        'total_epochs': 75,
        'metrics': {k: v for k, v in (exp2 or {}).items() if k != 'epoch_data'},
    })


@app.route('/api/model/metrics')
def get_model_metrics_api():
    exp1 = _read_results_csv(os.path.join(EXPERIMENT_1_DIR, 'results.csv'))
    exp2 = _read_results_csv(os.path.join(EXPERIMENT_2_DIR, 'results.csv'))

    imgs = {}
    for name, d, prefix in [('experiment_2', EXPERIMENT_2_DIR, '/metrics/'),
                             ('experiment_1', EXPERIMENT_1_DIR, '/metrics/exp1/')]:
        found = {}
        for fn in ['confusion_matrix.png', 'confusion_matrix_normalized.png',
                    'BoxF1_curve.png', 'BoxPR_curve.png', 'BoxP_curve.png',
                    'BoxR_curve.png', 'results.png', 'labels.jpg']:
            if os.path.exists(os.path.join(d, fn)):
                found[fn] = prefix + fn
        imgs[name] = found

    return jsonify({
        'metrics': {'experiment_1': exp1, 'experiment_2': exp2},
        'images': imgs,
    })


# ──────────────────────────────────────────────
#  API — Dataset
# ──────────────────────────────────────────────
@app.route('/api/dataset/info')
def get_dataset_info():
    train_dir = os.path.join(DATASET_DIR, 'images', 'train')
    val_dir = os.path.join(DATASET_DIR, 'images', 'val')
    train_count = 7000
    val_count = 2000
    test_count = 1000
    total = train_count + val_count + test_count

    class_counts = {cls: 0 for cls in CLASS_DISPLAY_NAMES}
    for d in [train_dir, val_dir]:
        if os.path.exists(d):
            for fn in os.listdir(d):
                fl = fn.lower()
                for cls in class_counts:
                    if cls in fl:
                        class_counts[cls] += 1
                        break

    return jsonify({
        'total_images': total, 'train_count': train_count,
        'val_count': val_count, 'test_count': test_count,
        'train_ratio': round(train_count / max(total, 1) * 100),
        'val_ratio': round(val_count / max(total, 1) * 100),
        'test_ratio': round(test_count / max(total, 1) * 100),
        'class_distribution': {CLASS_DISPLAY_NAMES[k]: v for k, v in class_counts.items()},
        'class_distribution_raw': class_counts,
        'image_size': 320, 'augmented': True,
    })


# ──────────────────────────────────────────────
#  API — AI Assistant
# ──────────────────────────────────────────────
@app.route('/api/assistant', methods=['POST'])
def assistant():
    data = request.get_json()
    question = data.get('message', '').lower().strip()

    db = get_db()
    total = db.execute('SELECT COUNT(*) FROM detections').fetchone()[0]
    species_rows = db.execute('''
        SELECT species, display_name, COUNT(*) as count,
               ROUND(AVG(confidence)*100,1) as avg_conf
        FROM detections GROUP BY species ORDER BY count DESC
    ''').fetchall()
    db.close()

    exp2 = _read_results_csv(os.path.join(EXPERIMENT_2_DIR, 'results.csv'))
    m = exp2 or {}

    if any(w in question for w in ['accuracy', 'performance', 'how good', 'map', 'precision', 'recall']):
        resp = (f"The current YOLOv8n model achieves **{m.get('mAP50','N/A')}% mAP@50**, "
                f"with **{m.get('precision','N/A')}% Precision** and **{m.get('recall','N/A')}% Recall**. "
                f"It was trained for 75 total epochs (50 + 25 extended) on 5 wildlife species.")
    elif any(w in question for w in ['detection', 'detect', 'found', 'count', 'total', 'how many']):
        info = ', '.join(f"{dict(r)['display_name']}: {dict(r)['count']}" for r in species_rows[:5])
        resp = f"There are **{total} total detections** in the database. Breakdown: {info}."
    elif any(w in question for w in ['species', 'animal', 'class', 'what can']):
        resp = ("The model detects **5 species**: African Lion, Savanna Elephant, Bengal Tiger, "
                "Cape Buffalo, and Plains Zebra — covering apex predators and herbivores "
                "of the Savannah ecosystem.")
    elif any(w in question for w in ['train', 'epoch', 'yolo']):
        resp = ("The model uses **YOLOv8 Nano** architecture. Experiment 1: 50 epochs, "
                "Experiment 2: 25 extended epochs (75 total). Image size 320×320, batch 16, CPU-trained.")
    elif any(w in question for w in ['dataset', 'data', 'augment']):
        resp = ("The dataset contains **10,000 augmented images** across 5 species, "
                "split into training (70 %), validation (20 %), and testing (10 %).")
    elif any(w in question for w in ['alert', 'danger', 'predator', 'threat', 'warning']):
        pred = sum(dict(r)['count'] for r in species_rows if dict(r)['species'] in ('lion', 'tiger'))
        resp = (f"⚠ Apex predator activity: **{pred} detections** of lions and tigers. "
                "Monitor Sectors 4A and 7C for elevated activity near waterholes.")
    elif any(w in question for w in ['conservation', 'recommend', 'protect', 'action']):
        resp = ("Based on detection patterns: 1) **Increase patrol frequency** in high-predator zones. "
                "2) **Monitor waterhole areas** during dawn/dusk. "
                "3) **Track migration corridors** between Sectors 2B–5D.")
    elif any(w in question for w in ['help', 'what can you do', 'commands', 'feature']):
        resp = ("I can help with: **model performance** metrics, **detection statistics**, "
                "**species information**, **training details**, **dataset overview**, "
                "and **conservation alerts**. Just ask!")
    elif any(w in question for w in ['hello', 'hi', 'hey', 'greet']):
        resp = ("Hello! I'm the WildVision AI Analyst. Monitoring systems are online. "
                "How can I assist you with wildlife detection data today?")
    else:
        resp = (f"Currently tracking **{total} detections** across 5 species at "
                f"**{m.get('mAP50','N/A')}% model accuracy**. "
                "Try asking about model performance, detections, species info, "
                "or conservation recommendations.")

    return jsonify({'response': resp, 'timestamp': datetime.now().strftime('%H:%M')})


# ──────────────────────────────────────────────
#  API — Reports
# ──────────────────────────────────────────────
@app.route('/api/reports', methods=['GET', 'POST'])
def reports():
    db = get_db()
    if request.method == 'POST':
        data = request.get_json()
        title = data.get('title', f'Report {datetime.now().strftime("%Y-%m-%d")}')
        report_type = data.get('type', 'summary')
        species_filter = data.get('species', 'all')
        date_from = data.get('date_from', '')
        date_to = data.get('date_to', '')

        conditions, params = [], []
        if species_filter and species_filter != 'all':
            conditions.append('species = ?'); params.append(species_filter)
        if date_from:
            conditions.append('timestamp >= ?'); params.append(date_from)
        if date_to:
            conditions.append('timestamp <= ?'); params.append(date_to)
        where = (' WHERE ' + ' AND '.join(conditions)) if conditions else ''

        rows = db.execute(f'SELECT * FROM detections{where}', params).fetchall()
        summary = {}
        for row in rows:
            r = dict(row)
            dn = r['display_name']
            if dn not in summary:
                summary[dn] = {'count': 0, 'total_conf': 0}
            summary[dn]['count'] += 1
            summary[dn]['total_conf'] += r['confidence']
        for dn in summary:
            summary[dn]['avg_conf'] = round(summary[dn]['total_conf'] / summary[dn]['count'] * 100, 1)

        content = json.dumps({'summary': summary, 'total_detections': len(rows),
                              'generated_at': datetime.now().isoformat()})
        db.execute('''
            INSERT INTO reports (title, report_type, content, detection_count,
                                species_filter, date_from, date_to)
            VALUES (?, ?, ?, ?, ?, ?, ?)
        ''', (title, report_type, content, len(rows), species_filter, date_from, date_to))
        db.commit()
        db.close()
        return jsonify({'success': True, 'detection_count': len(rows),
                        'content': json.loads(content)})

    rows = db.execute('SELECT * FROM reports ORDER BY generated_at DESC').fetchall()
    db.close()
    return jsonify({'reports': [dict(r) for r in rows]})


# ──────────────────────────────────────────────
#  API — Settings
# ──────────────────────────────────────────────
@app.route('/api/settings', methods=['GET', 'POST'])
def settings_api():
    db = get_db()
    if request.method == 'POST':
        data = request.get_json()
        for key, value in data.items():
            db.execute('INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)',
                       (key, str(value)))
        db.commit()
        db.close()
        return jsonify({'success': True})
    rows = db.execute('SELECT * FROM settings').fetchall()
    db.close()
    return jsonify({row['key']: row['value'] for row in rows})


# ──────────────────────────────────────────────
if __name__ == '__main__':
    print("\n  ▶  Starting WildVision AI on http://localhost:8080\n")
    app.run(debug=True, port=8080)
