# Conciergerie des Auronais — application de bureau

Tableau de bord (Mac et Windows) lisant Airtable en direct.

## Installer l'application
1. Dans l'onglet **Actions** du dépôt GitHub, lance « Build desktop apps » (Run workflow), ou crée un tag `v1.0.0`.
2. Télécharge l'installateur dans les *artifacts* de l'exécution (ou dans **Releases** si tu as utilisé un tag) :
   - Mac : fichier `.dmg` ; Windows : fichier `.exe`.
3. **Mac** : glisse l'app dans Applications. Au premier lancement : clic droit > Ouvrir (app non signée). Si macOS dit « endommagée » : `xattr -cr "/Applications/Conciergerie des Auronais.app"`.
   **Windows** : SmartScreen peut avertir : « Informations complémentaires » > « Exécuter quand même ».

## Jeton Airtable (une seule fois)
1. https://airtable.com/create/tokens > *Create new token*.
2. Scope : uniquement `data.records:read`. Accès : la base `appbZwHABq0FBRm9A`.
3. Colle le jeton (`pat…`) au premier lancement. Il est chiffré sur ton ordinateur. Menu *Tableau de bord > Jeton Airtable…* pour le changer.

## Développement
```
npm install
npm start          # lance l'app
node test-jsdom.js # test de fumée avec fausses données
npm run dist       # installateur local
```
