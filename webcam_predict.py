import cv2
from ultralytics import YOLO

def run_webcam_prediction():
    print("Loading custom trained model...")
    # Load your custom trained Nano model
    model_path = r"C:\Users\kct\Desktop\project\runs\detect\wildlife_yolov8n_50e\weights\best.pt"
    model = YOLO(model_path)
    
    print("Starting webcam... (Press 'q' or 'ESC' to close the window)")
    # Initialize the webcam using DirectShow (fixes hanging issues on Windows)
    cap = cv2.VideoCapture(0, cv2.CAP_DSHOW)
    
    if not cap.isOpened():
        print("Error: Could not open the webcam.")
        return

    while True:
        # Read a frame from the webcam
        success, frame = cap.read()
        
        if not success:
            print("Failed to grab frame from webcam. Exiting...")
            break
            
        # Run YOLOv8 prediction on the live frame
        # conf=0.5 means it will only show a box if it is at least 50% sure
        results = model(frame, conf=0.5, verbose=False)
        
        # Get the frame with the bounding boxes drawn on it
        annotated_frame = results[0].plot()
        
        # Display the resulting frame on the screen
        cv2.imshow("Wildlife Detection Live Demo", annotated_frame)
        
        # Wait for a key press for 1 millisecond
        key = cv2.waitKey(1) & 0xFF
        
        # If the user presses 'q' or the ESC key (27), break the loop
        if key == ord('q') or key == 27:
            print("Closing webcam demo...")
            break

    # Release the webcam and close the window
    cap.release()
    cv2.destroyAllWindows()

if __name__ == "__main__":
    run_webcam_prediction()
