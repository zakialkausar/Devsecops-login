pipeline {
    agent any

    stages {
        stage('Checkout') {
            steps {
                checkout scm
            }
        }
        stage('Gitleaks Secret Detection') {
            steps {
                bat '"C:\\Tools\\Gitleaks\\gitleaks.exe" version'
                bat '"C:\\Tools\\Gitleaks\\gitleaks.exe" git . --redact=100 --no-banner'
            }
        }

        stage('Install Dependencies') {
            steps {
                bat 'npm ci'
            }
        }

        stage('Check Node Environment') {
            steps {
                bat 'where node'
                bat 'node --version'
                bat 'npm --version'
            }
        }

        stage('SCA - NPM Audit') {
            steps {
                script {
                    bat 'if not exist reports\\sca mkdir reports\\sca'

                    def auditStatus = bat(
                        returnStatus: true,
                        script: 'npm audit --json > reports\\sca\\npm-audit-jenkins.json'
                    )

                    def productionAuditStatus = bat(
                        returnStatus: true,
                        script: 'npm audit --omit=dev --json > reports\\sca\\npm-audit-production-jenkins.json'
                    )

                    echo "Full dependency audit exit code: ${auditStatus}"
                    echo "Production dependency audit exit code: ${productionAuditStatus}"
                }
            }
        }

        stage('Test') {
            steps {
                bat 'npm test'
            }
        }

        stage('SonarQube SAST') {
            steps {
                script {
                    def scannerHome = tool 'SonarScanner'

                    withSonarQubeEnv('SonarQube') {
                        withEnv(["PATH+SONAR=${scannerHome}\\bin"]) {
                            bat 'sonar-scanner.bat'
                        }
                    }
                }
            }
        }
        stage('SCA Quality Gate') {
            steps {
                bat 'node scripts\\sca-quality-gate.js reports\\sca\\npm-audit-jenkins.json reports\\sca\\npm-audit-production-jenkins.json'
            }
        }
    }

    post {
        always {
            archiveArtifacts(
                artifacts: 'reports/sca/npm-audit-jenkins.json,reports/sca/npm-audit-production-jenkins.json',
                allowEmptyArchive: false
            )
        }
    }
}
