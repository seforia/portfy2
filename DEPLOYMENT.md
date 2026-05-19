# Canliya Alma

Bu proje iki parcadan olusur:

- `frontend/`: GitHub Pages uzerinde ucretsiz yayinlanir.
- `backend/`: FastAPI oldugu icin GitHub Pages'te calismaz; ucretsiz Render Web Service ile yayinlanir.

## 1. Backend'i Render'a bagla

1. Render hesabinda **New > Blueprint** sec.
2. GitHub reposu olarak `gecekodu/hackathonBistArena` reposunu sec.
3. Render kokteki `render.yaml` dosyasini okuyup `borsaarena-api` servisini olusturur.
4. Gerekirse su environment variable'lari Render panelinden ekle:
   - `GEMINI_API_KEY`
   - `FIREBASE_PROJECT_ID`
   - `FIREBASE_CLIENT_EMAIL`
   - `FIREBASE_PRIVATE_KEY`
   - `FIREBASE_DATABASE_URL`
5. Deploy bitince backend adresini not al. Ornek: `https://borsaarena-api.onrender.com`.

## 2. GitHub Pages'i ac

1. GitHub reposunda **Settings > Pages** sayfasina git.
2. **Build and deployment > Source** alanini **GitHub Actions** yap.
3. **Settings > Secrets and variables > Actions > Variables** altinda yeni variable ekle:
   - Name: `VITE_API_URL`
   - Value: Render backend URL'i, ornek `https://borsaarena-api.onrender.com`
4. `main` branch'e push yapildiginda frontend otomatik yayinlanir.

## 3. Canli URL

GitHub Pages URL'i su formda olur:

```text
https://gecekodu.github.io/hackathonBistArena/
```

Backend URL'i degisirse sadece GitHub Actions variable'i olan `VITE_API_URL` degerini guncelleyip workflow'u tekrar calistir.
