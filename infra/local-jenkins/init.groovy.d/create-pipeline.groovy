import jenkins.model.*
import hudson.security.*
import org.jenkinsci.plugins.workflow.job.WorkflowJob
import org.jenkinsci.plugins.workflow.cps.CpsScmFlowDefinition
import hudson.plugins.git.GitSCM
import hudson.plugins.git.BranchSpec
import hudson.plugins.git.UserRemoteConfig

def instance = Jenkins.getInstanceOrNull()
if (instance == null) {
    return
}

// Configure a local admin account (defaults to admin/admin for local dev only)
def adminUser = System.getenv("JENKINS_ADMIN_USER") ?: "admin"
def adminPass = System.getenv("JENKINS_ADMIN_PASS") ?: "admin"

if (!(instance.getSecurityRealm() instanceof HudsonPrivateSecurityRealm)) {
    def realm = new HudsonPrivateSecurityRealm(false)
    realm.createAccount(adminUser, adminPass)
    instance.setSecurityRealm(realm)

    def strategy = new FullControlOnceLoggedInAuthorizationStrategy()
    strategy.setAllowAnonymousRead(false)
    instance.setAuthorizationStrategy(strategy)
}

// Auto-create the B22_IT_Group_25 Pipeline job if it does not already exist
def jobName = "B22_IT_Group_25"
def repoUrl = System.getenv("JENKINS_REPO_URL") ?: "https://github.com/CharukaVithana/B22_IT_Group_25.git"
def branchSpec = System.getenv("JENKINS_BRANCH") ?: "*/main"

if (instance.getItem(jobName) == null) {
    def job = instance.createProject(WorkflowJob, jobName)
    def scm = new GitSCM(
        [new UserRemoteConfig(repoUrl, null, null, null)],
        [new BranchSpec(branchSpec)],
        null,
        null,
        []
    )
    def definition = new CpsScmFlowDefinition(scm, "Jenkinsfile")
    definition.setLightweight(true)
    job.setDefinition(definition)
    job.save()
    println("--> Created Pipeline job: ${jobName} (${repoUrl} @ ${branchSpec})")
}

instance.save()
