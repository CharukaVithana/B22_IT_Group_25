# Local Jenkins Setup

Spins up a local Jenkins instance on port `8081` with the Docker CLI, Docker Compose plugin, Pipeline + Git plugins, and the `B22_IT_Group_25` Pipeline job pre-configured automatically.

## Start (one command)

From the repository root:

```bash
docker compose -f infra/local-jenkins/docker-compose.yml up -d --build
```

Then open **http://localhost:8081** and sign in with:
- **Username:** `admin`
- **Password:** `admin`

The **`B22_IT_Group_25`** Pipeline job is already created and pointed at `Jenkinsfile` on `main`.

## Optional overrides

```bash
JENKINS_BRANCH="*/feature/my-branch" docker compose -f infra/local-jenkins/docker-compose.yml up -d --build
```

## Stop and remove

```bash
docker compose -f infra/local-jenkins/docker-compose.yml down -v
```
