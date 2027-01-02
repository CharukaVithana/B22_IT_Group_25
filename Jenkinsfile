pipeline {
    agent any

    options {
        timestamps()
        timeout(time: 20, unit: 'MINUTES')
        buildDiscarder(logRotator(numToKeepStr: '10'))
    }

    environment {
        COMPOSE_PROJECT_NAME = "itqa_build_${env.BUILD_NUMBER}"
        COMPOSE_NETWORK      = "itqa_build_${env.BUILD_NUMBER}_default"
        APP_URL              = 'http://app:8080'
    }

    stages {
        stage('Prepare workspace') {
            steps {
                script {
                    // Translate Jenkins container workspace path to host path for sibling Docker containers
                    env.HOST_WORKSPACE = env.WORKSPACE.replaceFirst('^/var/jenkins_home', '/var/lib/jenkins')
                    env.NPM_CACHE = "${env.JENKINS_HOME}/.cache/b22-it-group-25/npm"
                    env.HOST_NPM_CACHE = env.NPM_CACHE.replaceFirst('^/var/jenkins_home', '/var/lib/jenkins')
                }
                sh '''
                    rm -f automation/ci-logs/api.log automation/ci-logs/ui.log
                    if [ ! -f app/qa-training-app.jar ]; then
                        echo "ERROR: app/qa-training-app.jar not found."
                        echo "Place qa-training-app.jar in app/ (or download it in this stage) before running tests."
                        exit 1
                    fi
                    mkdir -p "${NPM_CACHE}"
                '''
            }
        }

        stage('Start MySQL & QA Training App') {
            steps {
                sh 'docker compose -f docker-compose.test.yml up -d --wait'
            }
        }

        stage('Automation (Cypress + Cucumber)') {
            steps {
                sh '''
                    set +x
                    docker run --rm \
                        -u "$(id -u):$(id -g)" \
                        -e HOME=/tmp \
                        -e NO_COLOR=1 \
                        -e FORCE_COLOR=0 \
                        -e CYPRESS_INSTALL_BINARY=0 \
                        -e CYPRESS_BASE_URL="${APP_URL}" \
                        --network "${COMPOSE_NETWORK}" \
                        -v "${HOST_WORKSPACE}/automation:/e2e" \
                        --mount "type=bind,source=${HOST_NPM_CACHE},target=/npm-cache" \
                        -w /e2e \
                        --entrypoint sh cypress/included:13.17.0 -ec '
                            timed() {
                                label="$1"
                                shift
                                started=$(date +%s)
                                step_status=0
                                "$@" || step_status=$?
                                echo "$label took $(($(date +%s) - started))s (exit $step_status)"
                                return "$step_status"
                            }
                            npm run report:clean
                            timed "Dependency install" npm ci --cache /npm-cache --prefer-offline --no-audit --no-fund
                            timed "TypeScript check" npm run typecheck
                            status=0
                            for suite in api ui; do
                                if find "src/test/$suite" -name "*.feature" | grep -q .; then
                                    timed "Cypress $suite" node scripts/run-ci-suite.cjs "$suite" || status=1
                                else
                                    echo "Skipping $suite suite (no feature files yet)"
                                fi
                            done
                            if [ -d allure-results ]; then
                                timed "Allure report" npm run report || echo "WARNING: Allure report generation failed"
                            else
                                echo "Skipping Allure report (no test results)"
                            fi
                            exit $status
                        '
                '''
            }
        }
    }

    post {
        always {
            archiveArtifacts artifacts: 'automation/cypress/screenshots/**',
                             allowEmptyArchive: true
            archiveArtifacts artifacts: 'automation/ci-logs/*.log',
                             allowEmptyArchive: true
            archiveArtifacts artifacts: 'automation/allure-report/index.html',
                             allowEmptyArchive: true
        }
        cleanup {
            sh 'docker compose -f docker-compose.test.yml down -v || true'
        }
    }
}
