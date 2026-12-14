import os, httpx
key = os.getenv("LLM_API_KEY") or input("Paste key: ").strip()
h = {"x-goog-api-key": key}
r = httpx.get("https://generativelanguage.googleapis.com/v1beta/models", headers=h, timeout=30)
print("LIST STATUS", r.status_code)
if r.status_code != 200:
    print(r.text[:600]); raise SystemExit
names = [m["name"].split("/")[1] for m in r.json().get("models", [])
         if "generateContent" in m.get("supportedGenerationMethods", [])]
flash = [n for n in names if "flash" in n and "image" not in n and "tts" not in n]
print("FLASH MODELS:", flash[:12])
for n in flash[:4]:
    p = httpx.post(f"https://generativelanguage.googleapis.com/v1beta/models/{n}:generateContent",
        headers=h, json={"contents":[{"parts":[{"text":"Reply with the word OK"}]}]}, timeout=40)
    print(n, "->", p.status_code, p.text[:150].replace("\n"," "))