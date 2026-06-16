# Comandos para subir a GitHub

Abre una terminal dentro de la carpeta `HelpMemory`.

```powershell
git init
git add .
git commit -m "Initial Help Memory release"
git branch -M main
git remote add origin https://github.com/TU_USUARIO/TU_REPOSITORIO.git
git push -u origin main
```

Reemplaza:

- `TU_USUARIO` por tu usuario de GitHub.
- `TU_REPOSITORIO` por el nombre del repositorio.

Antes de subir, puedes verificar:

```powershell
npm.cmd install
npx.cmd tsc --noEmit
```

