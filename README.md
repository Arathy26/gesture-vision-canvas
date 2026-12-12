# Gesture Canvas
A webcam-controlled object placement experiment for a laptop. Pinch to pick up a shape, move it into its matching outline, and open your fingers to drop it.

## Run in a second VS Code window on Windows
1. Extract the entire ZIP. In VS Code choose **File → New Window**, then **File → Open Folder** and select the extracted folder containing run.py.
2. Choose **Terminal → New Terminal** and run `py run.py` with Python 3. If your installation uses the python command, run `python run.py`.
3. The launcher opens a local page on a free port. If the browser does not open, copy the address printed in the terminal into Chrome or Edge.
4. Try dragging with the mouse. For hand control, enable the camera, allow access, and hold one open hand in view. The white dot follows your index fingertip. Pinch over a shape, drag and open to release. Restart trial clears current results, so export first.
5. Press Ctrl+C in this project's terminal to stop the server. Close the tab or select Stop camera to end webcam use.

Python only serves the static files. Browser JavaScript runs inference. No pip installs, npm setup or API key. The camera mode downloads MediaPipe Tasks Vision 0.10.21 from jsDelivr and Google's pretrained Hand Landmarker on first use. Camera frames stay in the browser. Pointer mode works offline. If the camera is busy, close other camera apps or try pointer mode.

## How it works
- index.html and style.css present the board, live camera preview and results.
- gesture.mjs measures thumb-to-index distance relative to palm width in video pixels. Two thresholds prevent small fluctuations from repeatedly grabbing and releasing.
- app.js mirrors and smooths fingertip coordinates, tracks the held object, and scores each deliberate drop by center distance. Losing a tracked hand cancels the grab without scoring a drop. Reopening the hand enables the next grab.
- run.py binds only to the loopback interface and lets the OS select an available port.

## Evaluate it for your portfolio
Use the same device, board size and lighting. Alternate five pointer trials with five hand trials, restarting and exporting each separately. The timer starts on the first successful grab and stops on the third correct placement. Each CSV row records input method, shape, hit or miss, center error as a fraction of board width, and elapsed seconds since first grab. Compare hits divided by total drops and median completed-trial time. Keep partial trials separate. These measure the interaction, not the underlying model's landmark accuracy. Report the number of people and trials alongside your results.

## Interview demo
Show a pointer trial, enable the webcam, complete a hand trial, and open the CSV. Explain why palm normalization helps at different camera distances, why grab and release use separate thresholds, and what happens when a hand leaves the frame. Tracking can degrade under occlusion or poor lighting. The application uses a pretrained model; the custom work is gesture interpretation, the interaction and evaluation.

Google's model guide: https://ai.google.dev/edge/mediapipe/solutions/vision/hand_landmarker/web_js
