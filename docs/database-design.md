# EcoTrack Database Design

EcoTrack uses a normalized relational schema persisted in `data/ecotrack.sqlite` via Node.js `node:sqlite`, designed around strict per-user data isolation (`WHERE userId = ?` enforced from verified session tokens).

## Entity Relationship Diagram

```
users (id PK)
  |--< activities (id PK, userId FK)
  |--< carbon_summaries (id PK, userId FK, UNIQUE(userId, date))
  |--< recommendations (id PK, userId FK)
  |--< achievements (id PK, userId FK, UNIQUE(userId, badgeType))
  |--- user_streaks (userId PK/FK)
```

## Collections / Tables

- **users**: `id`, `name`, `email`, `passwordHash`, `country`, `city`, `preferredUnits`, `dailyBudget`, `weeklyBudget`, `monthlyBudget`, `createdAt`
- **activities**: `id`, `userId`, `category`, `activityType`, `label`, `quantity`, `normalizedQuantity`, `trips`, `unit`, `emissionFactor`, `emissions`, `calculationSource`, `assumptions`, `activityDate`, `createdAt`
- **carbon_summaries**: `id`, `userId`, `date`, `transportationEmissions`, `foodEmissions`, `energyEmissions`, `totalEmissions`, `updatedAt`
- **recommendations**: `id`, `userId`, `title`, `recommendationText`, `category`, `impactEstimate`, `provider`, `generatedAt`
- **achievements**: `id`, `userId`, `badgeType`, `title`, `description`, `earnedAt`
- **user_streaks**: `userId`, `currentStreak`, `longestStreak`, `lastActivityDate`
