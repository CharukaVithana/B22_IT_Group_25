# B22_IT_Group_25

Group 25 tests the supplied QA Training App JAR with Cypress and Cucumber. See the [shared automation setup](automation/README.md) for prerequisites.

## Run a member's tests

| Member              | Module                                        | Instructions                                    |
| ------------------- | --------------------------------------------- | ----------------------------------------------- |
| Akith (224027R)     | Admin Category Management                     | [Run guide](automation/README-akith.md)         |
| Sakindu (224147J)   | Admin Plant Management                        | [Run guide](automation/README-sakindu.md)       |
| Garuka (224172F)    | Admin Sales and Dashboard                     | [Manual run guide](automation/README-garuka.md) |
| Tharin (224049K)    | Client Registration and Admin User Management | [Run guide](automation/README-tharin.md)        |
| Charuka (224204H)   | Client Plant Catalog and Details              | [Run guide](automation/README-charuka.md)       |
| Sachintha (224100K) | Buy Plant and My Purchases                    | [Run guide](automation/README-sachintha.md)     |

## Run in Jenkins

1. Start Docker Desktop. From the repository root, start the local Jenkins service:

   ```powershell
   docker compose -f infra/local-jenkins/docker-compose.yml up -d --build
   ```

2. Open [local Jenkins](http://localhost:8081) and sign in using the settings in the [local Jenkins setup guide](infra/local-jenkins/README.md).
3. Open **B22_IT_Group_25** and choose **Build Now**. The job checks out GitHub's `main` by default, so push the changes you want Jenkins to run before starting the build.
4. Open the build's **Console Output** for both suite results. Failure screenshots, when generated, are under **Artifacts**.

The [Jenkinsfile](Jenkinsfile) starts MySQL and the JAR in Docker, installs dependencies, type-checks the project, runs the API and UI suites, and tears down the test stack. The job runs the group suites, including known-bug scenarios. Use the member guides for targeted runs.

The current Docker pipeline starts a fresh database and has no catalog seed step. Charuka's catalog cases require the 16-plant fixture documented in the member guide. Without that fixture, catalog failures can be setup failures.

For the hosted setup, see the [infrastructure README](infra/README.md).
