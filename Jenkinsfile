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
        stage('Verify App JAR') {
            steps {
                script {
                    // Translate Jenkins container workspace path to host path for sibling Docker containers
                    env.HOST_WORKSPACE = env.WORKSPACE.replaceFirst('^/var/jenkins_home', '/var/lib/jenkins')
                }
                sh '''
                    if [ ! -f app/qa-training-app.jar ]; then
                        echo "ERROR: app/qa-training-app.jar not found."
                        echo "Place qa-training-app.jar in app/ (or download it in this stage) before running tests."
                        exit 1
                    fi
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
                    docker run --rm \
                        -u "$(id -u):$(id -g)" \
                        -e HOME=/tmp \
                        -e CYPRESS_INSTALL_BINARY=0 \
                        -e CYPRESS_BASE_URL="${APP_URL}" \
                        --network "${COMPOSE_NETWORK}" \
                        -v "${HOST_WORKSPACE}/automation:/e2e" \
                        -w /e2e \
                        --entrypoint sh cypress/included:13.17.0 -ec '
                            npm ci --no-audit --no-fund
                            npm run typecheck
                            rm -rf reports cypress/screenshots
                            mkdir -p reports/junit reports/cucumber
                            status=0
                            for suite in api ui; do
                                if find "src/test/$suite" -name "*.feature" | grep -q .; then
                                    npm run "test:$suite" -- \
                                        --reporter junit \
                                        --reporter-options "mochaFile=reports/junit/results-${suite}-[hash].xml,toConsole=false" \
                                        --env "htmlEnabled=true,htmlOutput=reports/cucumber/${suite}.html,messagesEnabled=true,messagesOutput=reports/cucumber/messages-${suite}.ndjson" || status=1
                                else
                                    echo "Skipping $suite suite (no feature files yet)"
                                fi
                            done
                            if ls reports/cucumber/messages-*.ndjson >/dev/null 2>&1; then
                                npx cucumber-merge-messages reports/cucumber/messages-*.ndjson | npx cucumber-html-formatter > reports/cucumber/index.html
                            fi
                            exit $status
                        '
                '''
            }
        }
    }

    post {
        always {
            junit allowEmptyResults: true,
                  testResults: 'automation/reports/junit/*.xml'
            publishHTML(target: [
                allowMissing         : true,
                alwaysLinkToLastBuild: true,
                keepAll              : true,
                reportDir            : 'automation/reports/cucumber',
                reportFiles          : 'index.html,api.html,ui.html',
                reportTitles         : 'Full Report,API Suite,UI Suite',
                reportName           : 'Cucumber Test Report'
            ])
            archiveArtifacts artifacts: 'automation/cypress/screenshots/**,automation/reports/cucumber/*.html',
                             allowEmptyArchive: true
            sh 'docker compose -f docker-compose.test.yml down -v || true'
        }
    }
}
