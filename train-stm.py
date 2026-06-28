import pandas as pd
import numpy as np
import re
import pickle
from sklearn.model_selection import train_test_split
from tensorflow.keras.preprocessing.text import Tokenizer
from tensorflow.keras.preprocessing.sequence import pad_sequences
from tensorflow.keras.models import Sequential
from tensorflow.keras.layers import LSTM, Dense, Embedding

# ================= LOAD ISOT DATA =================
fake = pd.read_csv("data/isot/Fake.csv")
real = pd.read_csv("data/isot/True.csv")

fake["label"] = 0
real["label"] = 1

df_isot = pd.concat([fake, real])
df_isot = df_isot[["text", "label"]]

# ================= LOAD LIAR (EXCEL) =================
liar = pd.read_excel("data/liar/liar.xlsx")

# Use correct column names
liar = liar[["Text", "Label"]]

# Rename for your model
liar.rename(columns={"Text": "text", "Label": "label"}, inplace=True)

# Convert labels to binary (fake/real)
def convert_label(x):
    x = str(x).lower()
    if x in ["true", "mostly-true"]:
        return 1   # REAL
    else:
        return 0   # FAKE

liar["label"] = liar["label"].apply(convert_label)
# ================= LOAD NEWS JSON (OPTIONAL) =================
try:
    news = pd.read_csv("data/extra/news_real.csv")
    df = pd.concat([df_isot, liar, news])
except:
    df = pd.concat([df_isot, liar])

# ================= CLEAN TEXT =================
def clean_text(text):
    text = str(text).lower()
    text = re.sub(r"http\S+", "", text)
    text = re.sub(r"[^a-zA-Z\s]", "", text)
    return text

df["text"] = df["text"].apply(clean_text)

df.dropna(inplace=True)
df.drop_duplicates(inplace=True)

# ================= SPLIT =================
y = df["label"]

X_train, X_test, y_train, y_test = train_test_split(
    X, y, test_size=0.2, random_state=42
)

# ================= TOKENIZER =================
tokenizer = Tokenizer(num_words=5000)
tokenizer.fit_on_texts(X_train)

X_train = tokenizer.texts_to_sequences(X_train)
X_test = tokenizer.texts_to_sequences(X_test)

X_train = pad_sequences(X_train, maxlen=200)
X_test = pad_sequences(X_test, maxlen=200)

# ================= MODEL =================
model = Sequential()
model.add(Embedding(5000, 64))
model.add(LSTM(64))
model.add(Dense(1, activation='sigmoid'))

model.compile(loss='binary_crossentropy', optimizer='adam', metrics=['accuracy'])

# ================= TRAIN =================
model.fit(X_train, y_train, epochs=3, batch_size=32)

# ================= EVALUATE =================
loss, acc = model.evaluate(X_test, y_test)
print("Accuracy:", acc)

# ================= SAVE =================
model.save("model/fake_news_model.h5")

with open("model/tokenizer.pkl", "wb") as f:
    pickle.dump(tokenizer, f)

print("✅ Model trained and saved")