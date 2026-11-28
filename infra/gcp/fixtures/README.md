# Lab 7 RG-01/RG-05 synthetic fixtures (one-time, additive)

Adds exactly three disposable synthetic assets, `L7SYN-01`, `L7SYN-02` and `L7SYN-03`, to production. They are assigned to the **existing** synthetic custodian `uat.custodian.a`. No account is created and no existing record is changed. Refs #83, #85.

**Why.** Production has 7 assets, and 6 of them carry active loans that can't be returned until #84. That leaves `UAT6-LAP-01` as the only available asset. A request needs an available asset, and the quota check runs after availability (CR-01 impact analysis §7.1). RG-01 (owner cancel, custodian decline) and RG-05 (E4–E9) therefore need three more available assets. The coverage plan is in #83.

**How.** It runs the repository's reviewed bootstrap CLI (`dist/bootstrap-cli.js`, `server/src/bootstrap.ts`) from the image already serving production, through a dedicated secret and a dedicated job. It does **not** use `release.sh bootstrap`, which reads the Lab 5 secret `kitloop-bootstrap-input:1` and rewrites the `kitloop_bootstrap` Cloud SQL label that `release.sh deploy` depends on. No SQL, no reseed, no deletion.

**Guarantees of the bootstrap code**
- One transaction under an advisory lock: either everything is written or nothing is.
- Existing users are matched by username and never modified. Their password is ignored, and a role conflict rolls back.
- An existing asset must match the manifest exactly, or the run rolls back.
- Assets and custodian assignments are only added. Rerunning the same manifest changes nothing.

**Prerequisites.** This PR is reviewed and merged. A dated joint authorization on #83 names this procedure, and the operator runs it in Google Cloud Shell. Each step's output is kept as evidence.

```bash
P=lab-5-cloud-deployment-514310; R=asia-southeast1; SA=kitloop-bootstrap@$P.iam.gserviceaccount.com
IMG=asia-southeast1-docker.pkg.dev/$P/kitloop/kitloop-app@sha256:d1fb55faaa05bc5915f8abbb2cccd5e005da5ec8f90238726562d158a43bf3e4
S=kitloop-lab7-fixtures-input; J=kitloop-lab7-fixtures
```

## 1. Preflight (read-only): stop if anything differs
1. **Serving image.** The serving revision's image digest equals `$IMG` (`bash infra/gcp/verify.sh public <release SHA>`, plus `gcloud run revisions describe`). The job uses this image, so nothing is rebuilt.
2. **Custodian and asset IDs.** Using the read-only fixture inventory:
   - `uat.custodian.a` signs in with role CUSTODIAN. If it doesn't exist, **stop**: bootstrap would create it with an unknown password.
   - `L7SYN-01..03` do not appear in the catalog.
3. **Nothing left over.** `gcloud secrets describe $S` and `gcloud run jobs describe $J` both report NOT_FOUND.
4. **Starting grants.** Record which roles `$SA` holds now. On the project: `gcloud projects get-iam-policy $P`. On `kitloop-database-url`: `gcloud secrets get-iam-policy`. Only grants added in step 3 below are removed in step 7.
5. **Backup.** Record the latest successful Cloud SQL backup ID and time.

## 2. Manifest and secret
```bash
git clone -q https://github.com/gearstack-studio/kitloop.git ~/kitloop-fixtures && cd ~/kitloop-fixtures && git checkout -q <merged commit>
mkdir -p ~/lab7-fixtures && bash infra/gcp/fixtures/make-fixture-manifest.sh ~/lab7-fixtures/manifest.json   # must print PASS
gcloud secrets create $S --project=$P --replication-policy=user-managed --locations=$R --data-file=$HOME/lab7-fixtures/manifest.json
shred -u ~/lab7-fixtures/manifest.json
```

## 3. Temporary grants (only the ones step 1.4 showed as missing)
```bash
gcloud projects add-iam-policy-binding $P --member=serviceAccount:$SA --role=roles/cloudsql.client --condition=None >/dev/null
for s in kitloop-database-url $S; do
  gcloud secrets add-iam-policy-binding $s --project=$P --member=serviceAccount:$SA --role=roles/secretmanager.secretAccessor >/dev/null
done
```

## 4. Create the job (does not run it)
`jobs create` fails if the name exists, so it can never modify another job.
```bash
gcloud run jobs create $J --project=$P --region=$R --image=$IMG --service-account=$SA \
  --network=kitloop-vpc --subnet=kitloop-run --vpc-egress=private-ranges-only \
  --set-cloudsql-instances=$P:$R:kitloop-pg \
  --set-secrets=DATABASE_URL=kitloop-database-url:1,BOOTSTRAP_INPUT=$S:1 \
  --set-env-vars=NODE_ENV=production --command=node --args=dist/bootstrap-cli.js \
  --tasks=1 --parallelism=1 --max-retries=0 --task-timeout=10m --labels=purpose=lab7-rg01
gcloud run jobs describe $J --project=$P --region=$R --format=yaml
```
In the YAML, check each of these before going on:
- the image is the `@sha256:d1fb55fa…` digest;
- `serviceAccountName` is `kitloop-bootstrap@…`;
- the Cloud SQL instance is `…:kitloop-pg`, on `kitloop-vpc`/`kitloop-run` with `private-ranges-only`;
- `taskCount 1`, `maxRetries 0`;
- `command [node]`, `args [dist/bootstrap-cli.js]`;
- both secrets appear only as `secretKeyRef` with version `'1'`.

## 5. Execute once (separate typed confirmation)
```bash
read -r -p "Type $P/lab7-fixtures to execute: " a && [ "$a" = "$P/lab7-fixtures" ] && \
  gcloud run jobs execute $J --project=$P --region=$R --wait
```
Expected log line: `Bootstrap completed; existing passwords and records preserved`.
- Exit 2 means a configuration conflict; exit 1 means the transaction rolled back. In both cases **nothing was written**. Stop and report.

## 6. Verify (read-only)
Rerun the fixture inventory. Expected:
- `L7SYN-01..03` are available in the catalog;
- `uat.custodian.a` is unchanged, and still sees the same four PENDING requests;
- `uat.custodian.b` is still assigned to none of them;
- the borrowers' counts are unchanged.

## 7. Cleanup (always, including after a failure)
```bash
gcloud secrets versions disable 1 --secret=$S --project=$P
gcloud secrets remove-iam-policy-binding $S --project=$P --member=serviceAccount:$SA --role=roles/secretmanager.secretAccessor
# Only if step 3 added them:
gcloud secrets remove-iam-policy-binding kitloop-database-url --project=$P --member=serviceAccount:$SA --role=roles/secretmanager.secretAccessor
gcloud projects remove-iam-policy-binding $P --member=serviceAccount:$SA --role=roles/cloudsql.client --condition=None
gcloud run jobs delete $J --project=$P --region=$R --quiet   # after the execution log is saved
```
**Rollback.** Before execution, delete the job; no database change has happened. A failed execution has written nothing. A successful execution is retained by design: three synthetic assets and their custodian assignments, kept as audit history (OD-13 D-5).
