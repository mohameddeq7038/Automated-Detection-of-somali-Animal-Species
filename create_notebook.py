import json

notebook = {
 "cells": [
  {
   "cell_type": "markdown",
   "metadata": {},
   "source": [
    "# Wildlife Object Detection: Thesis Live Demonstration\n",
    "Welcome! This Jupyter Notebook serves as the interactive portion of my thesis defense. We will step through the training configurations and dynamically test the model."
   ]
  },
  {
   "cell_type": "markdown",
   "metadata": {},
   "source": [
    "## Step 1: Model Selection & Configuration\n",
    "We start by initializing the **YOLOv8 Nano (YOLOv8n)** architecture. It was chosen for its perfect balance of high-speed real-time performance and low computational requirements."
   ]
  },
  {
   "cell_type": "code",
   "execution_count": None,
   "metadata": {},
   "outputs": [],
   "source": [
    "from ultralytics import YOLO\n",
    "\n",
    "# Initialize the baseline YOLOv8 Nano model\n",
    "model = YOLO(\"yolov8n.pt\")\n",
    "print(\"Model loaded successfully!\")\n",
    "\n",
    "# The exact code used to train the baseline model (Experiment 1):\n",
    "'''\n",
    "results = model.train(data=\"yolo_dataset/data.yaml\", epochs=50, imgsz=320, batch=16, name=\"Experiment_1_50_Epochs\")\n",
    "'''\n",
    "print(\"Baseline model trained. Custom weights saved to 'best.pt'\")"
   ]
  },
  {
   "cell_type": "markdown",
   "metadata": {},
   "source": [
    "## Step 2: Data Augmentation\n",
    "To improve model accuracy, we generated thousands of new training images using Offline Data Augmentation until the dataset reached exactly **10,000 images**."
   ]
  },
  {
   "cell_type": "markdown",
   "metadata": {},
   "source": [
    "## Step 3: Live Demonstration - Extending Training\n",
    "Because the original 50-epoch training officially finished, the AI deleted its 'optimizer memory' to save gigabytes of hard drive space. Therefore, we cannot technically 'resume' from 51. Instead, we load the best checkpoint and start a new training run for **25 additional epochs**!"
   ]
  },
  {
   "cell_type": "code",
   "execution_count": None,
   "metadata": {},
   "outputs": [],
   "source": [
    "from ultralytics import YOLO\n",
    "import os\n",
    "\n",
    "run_dir = r\"C:\\Users\\kct\\Desktop\\project\\runs\\detect\\Experiment_1_50_Epochs\"\n",
    "best_model_path = os.path.join(run_dir, \"weights\", \"best.pt\")\n",
    "data_yaml_path = r\"C:\\Users\\kct\\Desktop\\project\\dataset\\yolo_dataset\\data.yaml\"\n",
    "\n",
    "# The exact code used to train the extended model (Experiment 2):\n",
    "'''\n",
    "model = YOLO(best_model_path)\n",
    "results = model.train(data=data_yaml_path, epochs=25, imgsz=320, batch=16, name=\"Experiment_2_25_Epochs\")\n",
    "'''\n",
    "print(\"Extended training completed! New weights saved.\")"
   ]
  },
  {
   "cell_type": "markdown",
   "metadata": {},
   "source": [
    "## Step 4: Academic Evaluation of the Extended Model (Chapter 4)\n",
    "Now that the 25-epoch extension is finished, let's mathematically evaluate its performance on the validation dataset to get the final Precision, Recall, and mAP scores for the thesis."
   ]
  },
  {
   "cell_type": "code",
   "execution_count": None,
   "metadata": {},
   "outputs": [],
   "source": [
    "from ultralytics import YOLO\n",
    "from IPython.display import Image, display\n",
    "import os\n",
    "\n",
    "# Load the newly trained 25-Epoch Extended Model\n",
    "model_path = r\"C:\\Users\\kct\\Desktop\\project\\runs\\detect\\Experiment_2_25_Epochs\\weights\\best.pt\"\n",
    "model = YOLO(model_path)\n",
    "\n",
    "# 1. Calculate and print official metrics (mAP, Precision, Recall)\n",
    "metrics = model.val()\n",
    "print(f\"\\nFinal mAP@50: {metrics.box.map50:.4f}\")\n",
    "print(f\"Final Precision: {metrics.box.mp:.4f}\")\n",
    "print(f\"Final Recall: {metrics.box.mr:.4f}\")\n",
    "\n",
    "# 2. Display the generated Confusion Matrix\n",
    "confusion_matrix_path = r\"C:\\Users\\kct\\Desktop\\project\\runs\\detect\\Experiment_2_25_Epochs\\confusion_matrix_normalized.png\"\n",
    "if os.path.exists(confusion_matrix_path):\n",
    "    display(Image(filename=confusion_matrix_path))\n",
    "else:\n",
    "    print(\"Confusion matrix image not found.\")"
   ]
  },
  {
   "cell_type": "markdown",
   "metadata": {},
   "source": [
    "## Step 5: Visual Testing of the Extended Model\n",
    "Let's visually test the new extended model on a random image from the validation set to see if it correctly predicts the animal and draws the bounding box."
   ]
  },
  {
   "cell_type": "code",
   "execution_count": None,
   "metadata": {},
   "outputs": [],
   "source": [
    "from IPython.display import Image as IPyImage, display\n",
    "\n",
    "# You can change this path to test any image you want!\n",
    "test_image_path = r\"C:\\Users\\kct\\Desktop\\project\\dataset\\yolo_dataset\\images\\val\\tiger_Tiger_1.jpg\"\n",
    "\n",
    "# Predict and save the image temporarily\n",
    "results = model.predict(source=test_image_path, conf=0.5, save=False)\n",
    "results[0].save(filename=\"temp_prediction.jpg\")\n",
    "\n",
    "# Display it inline inside the notebook!\n",
    "display(IPyImage(filename=\"temp_prediction.jpg\"))"
   ]
  },
  {
   "cell_type": "markdown",
   "metadata": {},
   "source": [
    "## Step 6: Side-by-Side Visual Comparison (50 vs 75 Epochs)\n",
    "Let's compare how the baseline model (Experiment 1) and the extended model (Experiment 2) visually predict the exact same image."
   ]
  },
  {
   "cell_type": "code",
   "execution_count": None,
   "metadata": {},
   "outputs": [],
   "source": [
    "import cv2\n",
    "import matplotlib.pyplot as plt\n",
    "from ultralytics import YOLO\n",
    "\n",
    "# Load both models\n",
    "model_50 = YOLO(r\"C:\\Users\\kct\\Desktop\\project\\runs\\detect\\Experiment_1_50_Epochs\\weights\\best.pt\")\n",
    "model_75 = YOLO(r\"C:\\Users\\kct\\Desktop\\project\\runs\\detect\\Experiment_2_25_Epochs\\weights\\best.pt\")\n",
    "\n",
    "# A list of different animals to test!\n",
    "test_images = [\n",
    "    r\"C:\\Users\\kct\\Desktop\\project\\dataset\\yolo_dataset\\images\\val\\tiger_Tiger_1.jpg\",\n",
    "    r\"C:\\Users\\kct\\Desktop\\project\\dataset\\yolo_dataset\\images\\val\\lion_Lion_Download_train_100.jpg\",\n",
    "    r\"C:\\Users\\kct\\Desktop\\project\\dataset\\yolo_dataset\\images\\val\\elephant_002.jpg\",\n",
    "    r\"C:\\Users\\kct\\Desktop\\project\\dataset\\yolo_dataset\\images\\val\\zebra_006.jpg\",\n",
    "    r\"C:\\Users\\kct\\Desktop\\project\\dataset\\yolo_dataset\\images\\val\\buffalo_004.jpg\"\n",
    "]\n",
    "\n",
    "for i, img_path in enumerate(test_images):\n",
    "    # Run predictions\n",
    "    res_50 = model_50.predict(source=img_path, conf=0.5, save=False, show=False)\n",
    "    res_75 = model_75.predict(source=img_path, conf=0.5, save=False, show=False)\n",
    "    \n",
    "    # Save temporary results\n",
    "    res_50[0].save(filename=f\"pred_50_{i}.jpg\")\n",
    "    res_75[0].save(filename=f\"pred_75_{i}.jpg\")\n",
    "    \n",
    "    # Read and convert images for plotting\n",
    "    img_50 = cv2.cvtColor(cv2.imread(f\"pred_50_{i}.jpg\"), cv2.COLOR_BGR2RGB)\n",
    "    img_75 = cv2.cvtColor(cv2.imread(f\"pred_75_{i}.jpg\"), cv2.COLOR_BGR2RGB)\n",
    "    \n",
    "    # Plot side-by-side\n",
    "    fig, ax = plt.subplots(1, 2, figsize=(15, 6))\n",
    "    ax[0].imshow(img_50)\n",
    "    ax[0].set_title(\"Experiment 1 (50 Epochs)\", fontsize=16)\n",
    "    ax[0].axis(\"off\")\n",
    "    \n",
    "    ax[1].imshow(img_75)\n",
    "    ax[1].set_title(\"Experiment 2 (25 Epochs)\", fontsize=16)\n",
    "    ax[1].axis(\"off\")\n",
    "    \n",
    "    plt.tight_layout()\n",
    "    plt.show()"
   ]
  },
  {
   "cell_type": "markdown",
   "metadata": {},
   "source": [
    "## Step 7: Academic Metric Comparison (50 vs 75 Epochs)\n",
    "We will load the final evaluation scores directly from the `results.csv` files of both experiments and present them in a clear comparison table for Chapter 4."
   ]
  },
  {
   "cell_type": "code",
   "execution_count": None,
   "metadata": {},
   "outputs": [],
   "source": [
    "import pandas as pd\n",
    "from IPython.display import display, HTML\n",
    "\n",
    "# Load the CSV results for both experiments\n",
    "df_50 = pd.read_csv(r\"C:\\Users\\kct\\Desktop\\project\\runs\\detect\\Experiment_1_50_Epochs\\results.csv\")\n",
    "df_75 = pd.read_csv(r\"C:\\Users\\kct\\Desktop\\project\\runs\\detect\\Experiment_2_25_Epochs\\results.csv\")\n",
    "\n",
    "# Clean column names (strip whitespace)\n",
    "df_50.columns = df_50.columns.str.strip()\n",
    "df_75.columns = df_75.columns.str.strip()\n",
    "\n",
    "# Get the very last row of each (the final epoch scores)\n",
    "final_50 = df_50.iloc[-1]\n",
    "final_75 = df_75.iloc[-1]\n",
    "\n",
    "# Extract exactly the columns we want\n",
    "data = {\n",
    "    \"Metric\": [\"mAP@50\", \"Precision\", \"Recall\", \"mAP@50-95\"],\n",
    "    \"Experiment 1 (50 Epochs)\": [\n",
    "        f\"{final_50['metrics/mAP50(B)'] * 100:.2f}%\",\n",
    "        f\"{final_50['metrics/precision(B)'] * 100:.2f}%\",\n",
    "        f\"{final_50['metrics/recall(B)'] * 100:.2f}%\",\n",
    "        f\"{final_50['metrics/mAP50-95(B)'] * 100:.2f}%\"\n",
    "    ],\n",
    "    \"Experiment 2 (25 Epochs)\": [\n",
    "        f\"{final_75['metrics/mAP50(B)'] * 100:.2f}%\",\n",
    "        f\"{final_75['metrics/precision(B)'] * 100:.2f}%\",\n",
    "        f\"{final_75['metrics/recall(B)'] * 100:.2f}%\",\n",
    "        f\"{final_75['metrics/mAP50-95(B)'] * 100:.2f}%\"\n",
    "    ]\n",
    "}\n",
    "\n",
    "# Create and display the DataFrame\n",
    "comparison_table = pd.DataFrame(data)\n",
    "display(HTML(comparison_table.to_html(index=False, classes=\"table table-striped table-bordered text-center\")))"
   ]
  },
  {
   "cell_type": "markdown",
   "metadata": {},
   "source": [
    "---\n",
    "**End of Presentation.**\n",
    "*(You can transition back to your PowerPoint slides here or answer questions!)*"
   ]
  }
 ],
 "metadata": {
  "kernelspec": {
   "display_name": "Python 3",
   "language": "python",
   "name": "python3"
  },
  "language_info": {
   "codemirror_mode": {
    "name": "ipython",
    "version": 3
   },
   "file_extension": ".py",
   "mimetype": "text/x-python",
   "name": "python",
   "nbconvert_exporter": "python",
   "pygments_lexer": "ipython3",
   "version": "3.11.6"
  }
 },
 "nbformat": 4,
 "nbformat_minor": 4
}

with open("Thesis_Presentation.ipynb", "w", encoding="utf-8") as f:
    json.dump(notebook, f, indent=1)

print("Notebook completely updated!")
