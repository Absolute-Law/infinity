"""ai-research-assistant — AI/ML Project created by Infinity"""
import numpy as np
import pandas as pd
from sklearn.model_selection import train_test_split
from sklearn.preprocessing import StandardScaler
from sklearn.metrics import accuracy_score, classification_report

class Model:
    """Base model class — extend this for your ML pipeline"""
    def __init__(self, name="ai-research-assistant"):
        self.name = name
        self.scaler = StandardScaler()
        self.model = None
        self.is_trained = False

    def load_data(self, path="data.csv"):
        """Load and split dataset"""
        df = pd.read_csv(path)
        X = df.iloc[:, :-1].values
        y = df.iloc[:, -1].values
        X_train, X_test, y_train, y_test = train_test_split(X, y, test_size=0.2, random_state=42)
        X_train = self.scaler.fit_transform(X_train)
        X_test = self.scaler.transform(X_test)
        return X_train, X_test, y_train, y_test

    def train(self, X_train, y_train):
        """Override this method with your training logic"""
        raise NotImplementedError("Implement train() in subclass")

    def evaluate(self, X_test, y_test):
        """Evaluate model performance"""
        if not self.is_trained:
            print("Model not trained yet")
            return
        preds = self.model.predict(X_test)
        acc = accuracy_score(y_test, preds)
        print(f"Accuracy: {acc:.4f}")
        print(classification_report(y_test, preds))
        return acc

if __name__ == "__main__":
    print(f"ai-research-assistant AI/ML project ready")
    print("Edit main.py to build your model pipeline")