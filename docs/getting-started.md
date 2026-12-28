# Getting started

With this guide you set up XGRC on your computer and repair the first finding. You play two
people. **Ada** connects sources and leads the work. **Bea** approves.

The source is an emulator of AWS that runs on your computer, so you don't need an account. The password of each sample account is its name.

## Start the server

You need the tools from the [README](../README.md#try-it). In the root of the repository:

```shell
./gradlew images
cd deploy/compose
sh setup.sh
docker compose -f docker-compose.yml -f docker-compose.evaluation.yml up -d
```

`setup.sh` creates the passwords, the signing key of the server, and the file `.env`. It prints
the key ID of the server. You compare it later.

Stay in `deploy/compose` for the rest of this guide. Open `http://localhost:8080` in two
browsers, or in one normal and one private window. After a few seconds, the server is ready:

- In the first one, sign in as `admin`. This is Ada, who is administrator and lead.
- In the second one, sign in as `approver`. This is Bea.

## Prepare the source

Start the emulator and create a bucket that isn't protected:

```shell
docker run -d --name xgrc-aws --network xgrc_access --network-alias aws floci/floci:2.6.0

aws() {
  docker run --rm --network xgrc_access -e AWS_ENDPOINT_URL=http://aws:4566 \
    -e AWS_ACCESS_KEY_ID=test -e AWS_SECRET_ACCESS_KEY=test -e AWS_DEFAULT_REGION=us-east-1 \
    amazon/aws-cli:2.43.7 "$@"
}

aws s3api create-bucket --bucket invoices
aws s3api delete-public-access-block --bucket invoices
```

In this terminal, `aws` now talks to the emulator and never to a real account. Use the same
terminal until the end.

## Connect the source

1. As Ada, select **AWS** on the first page. Then select **Download invite.txt**. The file has a
   code that works once and for one hour. Leave the page open.
2. Connect the collector in the terminal. Then let it read once. Change the path if your browser
   saves files somewhere else:

   ```shell
   collector() {
     docker run --rm -i --network container:xgrc-server-1 --user "$(id -u):$(id -g)" \
       -v "$PWD/keys:/keys" -e XGRC_KEY_FILE=/keys/collector-aws.key \
       -e XGRC_AWS_REGIONS=us-east-1 -e AWS_ENDPOINT_URL=http://aws:4566 \
       -e AWS_ACCESS_KEY_ID=test -e AWS_SECRET_ACCESS_KEY=test \
       xgrc/collector-aws:0.1.0 "$@"
   }

   collector enroll http://127.0.0.1:8080 < ~/Downloads/invite.txt
   collector once
   ```

   `enroll` creates the signing key of the collector and registers its public part. Compare the
   **Server key ID** that it prints with the one on the page. `once` prints a line for each fact
   and ends with `12 accepted, 0 failed`. The list of all resources is incomplete, because
   this setup has no view for it. That's fine here.

3. The page now shows what the source reads. Select **Send for approval**.
4. As Bea, open **Approvals** and select **Approve**.

Until Bea approves, nothing that the source says counts. In a real account, you don't create an access key. The
[AWS collector](../deploy/aws/README.md) runs there with a role that only reads.

## Choose the owners

As Ada, open **Home**. XGRC asks who answers for the five areas.

1. Choose Ada Example for Technology, People, Contracts and money, and Security.
2. Choose Bea Example for Decisions. It has to be somebody else than for Security.
3. Select **Continue**, read the summary, and select **Start**.

![The page with the areas and the owner of each one](images/owners.png)

The start gives every usual task a date and writes a draft of every usual policy.

## Approve the policies

1. As Ada, open **Home** and find **Fill in 14 blanks in the policies**. Select **Fill in**.
2. Select **Use the usual values**. XGRC doesn't know the domain of the company yet, so three
   fields are still empty. Enter `security@example.com` for the security contact and the public security
   address, and `status.example.com` for the status page. Then select **Save**. A draft without
   blanks goes to the approver by itself.
3. As Bea, open **Home** and select **Review** under **Approve 10 policies**. Open and read
   what you want to check, then select **Approve 10**.

For 30 seconds, Bea can select **Stop**, and nothing has changed. After that, the policies are in
effect.

In a real company, read every rule before you approve it, and delete those that you don't
follow. An auditor checks what the policy says.

## Repair the first finding

1. As Ada, open **Home**. The first item is **Block public access to the bucket: invoices**.
   Select **Fix**. The page says what can happen and shows the command.
2. Copy the command and run it in the terminal:

   ```shell
   aws s3api put-public-access-block --bucket invoices --public-access-block-configuration "BlockPublicAcls=true,IgnorePublicAcls=true,BlockPublicPolicy=true,RestrictPublicBuckets=true"
   ```

3. Select **Mark as fixed**. The finding is still open and waits for the next check.
4. Let the collector read again. A real one does this every six hours:

   ```shell
   collector once
   ```

The page changes to **Fixed** and says which source saw it.

![The finding with its command](images/finding.png)

## Continue

- **Connect the company directory.** XGRC then knows who works here and who left. The setup has
  a Keycloak with invented people. As Ada, open **People > Accounts**, select **+ Source** and
  **Keycloak**, and download the invitation. Then run:

  ```shell
  docker compose -f docker-compose.yml -f docker-compose.evaluation.yml \
    run --rm -T directory enroll http://127.0.0.1:8080 < ~/Downloads/invite.txt
  docker compose -f docker-compose.yml -f docker-compose.evaluation.yml \
    run --rm -T directory once
  ```

  Send the source for approval and approve it as before.

- **Verify an audit package.** Open **Frameworks > SOC 2 > Audit package**, download the package,
  and check it as described in [Check an audit package](audit.md).
- **Install it for your company.** See [Installation](installation.md). This setup has known
  passwords, so don't build on it.

## Remove everything

```shell
docker rm -f xgrc-aws
docker compose -f docker-compose.yml -f docker-compose.evaluation.yml down --volumes
rm -r keys secrets archive .env
```
