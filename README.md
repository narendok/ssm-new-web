# SSM One Web

For a fresh portal, start with the [Web Portal Rebuild Blueprint](https://github.com/narendok/SSM-new/blob/main/01_Master_Architecture_and_Governance/WEB_PORTAL_REBUILD_BLUEPRINT.md). It defines the product, record ownership, role boundaries and acceptance order. Use the [Project Lifecycle Roadmap](docs/PROJECT_LIFECYCLE_ROADMAP.md) for current priorities and the [Web Implementation Plan](SSM_ONE_WEB_IMPLEMENTATION_PLAN.md) for technical detail and dated evidence.

GitHub sync and hosting deployment are separate steps. Use the isolated Shared TEST environment for synthetic records and live acceptance.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```
