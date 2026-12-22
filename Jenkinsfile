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

        stage('API Tests (Cucumber + RestAssured)') {
            steps {
                sh '''
                    mkdir -p /var/jenkins_home/.m2/repository
                    docker run --rm \
                        -u "$(id -u):$(id -g)" \
                        -e HOME=/tmp \
                        -e MAVEN_CONFIG=/tmp/.m2 \
                        --network "${COMPOSE_NETWORK}" \
                        -v "${HOST_WORKSPACE}/api-tests:/workspace" \
                        -v /var/lib/jenkins/.m2/repository:/tmp/.m2/repository \
                        -w /workspace \
                        maven:3.9-eclipse-temurin-21 \
                        mvn -B test -Dmaven.repo.local=/tmp/.m2/repository -Dapp.base.url="${APP_URL}"
                '''
            }
        }

        stage('UI Tests (Cypress)') {
            steps {
                sh '''
                    docker run --rm \
                        -u "$(id -u):$(id -g)" \
                        -e HOME=/tmp \
                        -e CYPRESS_BASE_URL="${APP_URL}" \
                        --network "${COMPOSE_NETWORK}" \
                        -v "${HOST_WORKSPACE}/ui-tests:/e2e" \
                        -w /e2e \
                        cypress/included:13.15.0
                '''
            }
        }
    }

    post {
        always {
            archiveArtifacts artifacts: 'api-tests/target/cucumber-reports/**, ui-tests/cypress/screenshots/**',
                             allowEmptyArchive: true
            sh 'docker compose -f docker-compose.test.yml down -v || true'
        }
    }
}
