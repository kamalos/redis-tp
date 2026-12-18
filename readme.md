
# Express MongoDB Redis Cache

API REST développée avec Express.js, MongoDB et Redis.

## Installation

```bash
npm install
```

## Démarrer le serveur

```bash
node index.js
```

## Endpoints

### 1. Seed Products

GET /seed/products

Récupère tous les produits de DummyJSON et les ajoute à MongoDB s'ils n'existent pas déjà.

### 2. Get Products

GET /products

Paramètres :
- limit : nombre de produits à récupérer (10 par défaut).
- skip : nombre de produits à ignorer (0 par défaut).

Exemple :

/products?limit=5&skip=10

## Redis Cache

Le cache utilise l'URL complète comme clé.

- HIT : données récupérées depuis Redis.
- MISS : données récupérées depuis MongoDB.

Durée du cache : 60 secondes.

Chaque réponse contient :
- cache
- duration
- products
- total
- limit
- skip
