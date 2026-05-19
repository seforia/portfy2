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
2. **Build and deployment > Source** alanini **Deploy from a branch** yap.
3. Branch olarak `main`, folder olarak `/docs` sec.
4. Kaydet. GitHub Pages siteyi su statik build'den yayinlar: `docs/`.

> Not: GitHub Actions workflow'u da hazir; fakat hesapta billing kilidi varsa Actions runner baslamaz. Billing kilidi kalkinca **Actions > Deploy frontend to GitHub Pages > Run workflow** ile manuel calistirabilirsin.

## 3. Backend URL'i

`docs/` build'i su backend URL'i ile derlendi:

```text
https://borsaarena-api.onrender.com
```

Render servis adini degistirirsen frontend'i tekrar build edip `docs/` klasorunu push etmek gerekir. GitHub Actions tekrar aktif olursa bunun yerine **Settings > Secrets and variables > Actions > Variables** altinda yeni variable ekle:

   - Name: `VITE_API_URL`
   - Value: Render backend URL'i, ornek `https://borsaarena-api.onrender.com`

## 4. Canli URL

GitHub Pages URL'i su formda olur:

```text
https://gecekodu.github.io/hackathonBistArena/
```

Backend URL'i degisirse `VITE_API_URL` degeriyle yeniden build al.
