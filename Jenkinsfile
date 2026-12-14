pipeline {
    agent any
    options {
        disableConcurrentBuilds()
        buildDiscarder(logRotator(numToKeepStr: '10'))
    }
    environment {
        AMBIENTE    = 'produccion'
        DEPLOY_USER = 'ubuntu'
        ASG_NAME    = 'asg-pnksecurity-app'
        AWS_REGION  = 'us-east-1'
    }
    stages {
        stage('Obtener codigo') {
            steps {
                checkout scm
                script {
                    env.GIT_COMMIT_SHORT = sh(script: 'git rev-parse --short HEAD', returnStdout: true).trim()
                    env.GIT_COMMIT_FULL  = sh(script: 'git rev-parse HEAD', returnStdout: true).trim()
                }
            }
        }
        stage('Instalar dependencias') {
            steps {
                sh 'npm ci'
            }
        }
        stage('Pruebas') {
            steps {
                sh 'npm test | tee test-report.txt'
            }
            post {
                always {
                    archiveArtifacts artifacts: 'test-report.txt', allowEmptyArchive: true
                }
            }
        }
        stage('Analisis de codigo y dependencias') {
            steps {
                sh '''
                    npm run lint
                    npm audit --audit-level=high | tee audit-report.txt
                '''
            }
            post {
                always {
                    archiveArtifacts artifacts: 'audit-report.txt', allowEmptyArchive: true
                }
            }
        }
        stage('Compilar') {
            steps {
                sh 'npm run build'
            }
        }
        stage('Desplegar') {
            steps {
                sh '''
                    export APP_HOSTS=$(aws ec2 describe-instances \
                      --region "$AWS_REGION" \
                      --filters "Name=tag:aws:autoscaling:groupName,Values=$ASG_NAME" "Name=instance-state-name,Values=running" \
                      --query "Reservations[*].Instances[*].PrivateIpAddress" \
                      --output text | tr '\n' ' ' | xargs)

                    if [ -z "$APP_HOSTS" ]; then
                      echo "ERROR: No se encontraron instancias activas en $ASG_NAME"
                      exit 1
                    fi

                    echo "Instancias activas detectadas en $ASG_NAME: $APP_HOSTS"
                    mkdir -p ~/.ssh
                    touch ~/.ssh/known_hosts
                    for HOST in $APP_HOSTS; do
                      ssh-keygen -R "$HOST" >/dev/null 2>&1 || true
                      ssh-keyscan -H "$HOST" >> ~/.ssh/known_hosts 2>/dev/null
                    done

                    chmod +x deploy/deploy.sh
                    ./deploy/deploy.sh "$AMBIENTE" "$GIT_COMMIT_FULL"
                '''
            }
        }
