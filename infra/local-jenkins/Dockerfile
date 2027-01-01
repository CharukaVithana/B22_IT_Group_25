FROM docker:27-cli AS docker-cli

FROM jenkins/jenkins:lts

USER root

# Copy Docker CLI and Compose plugin so Jenkinsfile can run docker compose & Cypress containers
COPY --from=docker-cli /usr/local/bin/docker /usr/local/bin/docker
COPY --from=docker-cli /usr/local/libexec/docker/cli-plugins/docker-compose /usr/local/lib/docker/cli-plugins/docker-compose

# Pre-install Pipeline, Git, Timestamper, JUnit, and HTML Publisher plugins
RUN jenkins-plugin-cli --plugins workflow-aggregator git timestamper junit htmlpublisher

# Auto-create the B22_IT_Group_25 Pipeline job and local admin user on boot
COPY init.groovy.d/create-pipeline.groovy /usr/share/jenkins/ref/init.groovy.d/create-pipeline.groovy

# Skip the interactive setup wizard and allow styled HTML reports in local development
ENV JAVA_OPTS="-Djenkins.install.runSetupWizard=false -Dhudson.model.DirectoryBrowserSupport.CSP="
