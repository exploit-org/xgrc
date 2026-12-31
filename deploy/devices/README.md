# Laptop collector

Use this page to connect the tool that manages your laptops to XGRC. The collector lists the laptops and desktops of your company and how they are protected. It works with Fleet, Microsoft Intune, and Jamf Pro. It only reads. It can't lock, wipe, or change a computer, and it installs nothing on one.

Run one collector for each tool. If the same laptop is in two tools, XGRC shows it once.

| Tool | Tested against |
| --- | --- |
| Fleet | A real Fleet 5.0.1 server in a container, with five simulated laptops and two policies. Labels, long lists, and Fleet 4 only against stand-ins |
| Microsoft Intune | Stand-ins that follow Microsoft's documentation. **Not yet tested on a real tenant** |
| Jamf Pro | Stand-ins that follow Jamf's documentation. **Not yet tested on a real server** |

Whether the program of your tool reads a laptop correctly isn't part of these tests.

## What it reads

| About each laptop | Fleet | Intune | Jamf Pro |
| --- | --- | --- | --- |
| Disk encryption | Yes. For Linux only when it is on | Windows and macOS | Yes |
| Screen lock | With a policy of yours | Doesn't tell | Doesn't tell |
| Version of the system | Yes | Yes | Yes |
| Whether you allow this version | With a policy of yours | Doesn't tell | Doesn't tell |
| Last contact | Yes | Yes | Yes |
| Model, serial number, and work address of the user | Yes | Yes | Yes |

If a tool doesn't tell something, the value is `unknown`. XGRC never counts it as good.

- **Serial numbers and people stay out of the signed evidence.** Model, serial number, and address travel separately, and XGRC can delete them. The evidence has only a fingerprint with a secret salt.
- **The collector passes on only the values in this table.** It doesn't request apps, browser data, files, locations, or recovery keys. Fleet and Jamf Pro always send network addresses along with a computer, and the collector drops them. From Intune, it doesn't request them.
- **Private computers are only counted.** The collector leaves out everything else about them, as far as the tool marks them. It also leaves out phones and tablets.

## Fleet

1. As an administrator of Fleet, open **Settings > Users** and create an API-only user with the role **Observer**. Every edition has this role.
2. Copy the token to a file. Fleet shows it only once, and it doesn't expire.
3. If Fleet also manages servers, create a label for the laptops. The collector leaves out Windows Server by itself, but Fleet doesn't tell a Linux laptop from a Linux server.
4. To check the screen lock, add a policy for it under **Policies**, such as **Screen lock enabled (macOS)** from Fleet's library. For the version of the system, write a policy with the lowest version that you allow.

Fleet Premium can limit the user to single addresses. The collector needs `GET /api/v1/fleet/hosts`, and with a label also `GET /api/v1/fleet/labels/:id/hosts`.

| Variable | Value |
| --- | --- |
| `XGRC_DEVICES_PROVIDER` | `fleet` |
| `XGRC_FLEET_URL` | Address of Fleet, such as `https://fleet.example.com` |
| `XGRC_FLEET_TOKEN_FILE` | File with the token |
| `XGRC_FLEET_SCREEN_LOCK_POLICY` | Optional number of the policy for the screen lock. It is at the end of the policy's address |
| `XGRC_FLEET_OS_POLICY` | Optional number of the policy for the version |
| `XGRC_FLEET_LABEL` | Optional number of the label. Only its computers count |

Good to know:

- One policy covers one system. For Windows and macOS together, write one policy with a query for both.
- A policy without a result leaves the laptop unknown, such as before its first run.
- Fleet names the user from your identity provider, from an address that an administrator entered, or from the profile in Chrome. The collector ignores private addresses such as `gmail.com`. If Chrome has several company profiles, nobody knows whose laptop it is.
- Without Fleet Premium, you can set the user only through the API: `PUT /api/v1/fleet/hosts/<number>/device_mapping`.
- Fleet reports a paused BitLocker as encrypted.
- Fleet marks a laptop as private only when its management was set up that way. If a private laptop only runs the agent, it looks like one of the company.

## Microsoft Intune

1. Create a key and a certificate:

   ```shell
   openssl req -x509 -newkey rsa:3072 -sha256 -days 365 -nodes \
     -subj "/CN=xgrc-devices" -keyout intune.key -out intune.crt
   ```

2. In the Entra admin center, open **App registrations > New registration**. Allow only accounts of your own organization, and enter no redirect URI.
3. Note the **Application (client) ID** and the **Directory (tenant) ID**.
4. Under **Certificates & secrets > Certificates**, upload `intune.crt`. Don't create a client secret.
5. Under **API permissions**, add the **application permission** `DeviceManagementManagedDevices.Read.All` of Microsoft Graph. Remove the delegated `User.Read` that is there by default. Then select **Grant admin consent**.
6. In the Intune admin center, set the ownership of company laptops to **Corporate**. Otherwise the collector leaves them out.

| Permission | Why it is needed | What else it opens |
| --- | --- | --- |
| `DeviceManagementManagedDevices.Read.All` | Lists the laptops | Everything that Intune knows about all devices, also phones: numbers, apps, and reports. Microsoft has nothing smaller |

The collector doesn't request recovery keys. Microsoft's own pages disagree on whether this permission could open keys for FileVault, so protect the certificate well. Don't grant any permission with `Write` or `PrivilegedOperations`.

| Variable | Value |
| --- | --- |
| `XGRC_DEVICES_PROVIDER` | `intune` |
| `XGRC_ENTRA_TENANT_ID` | Directory ID. A domain name doesn't work |
| `XGRC_ENTRA_CLIENT_ID` | Application ID |
| `XGRC_ENTRA_CERTIFICATE_FILE` | `intune.crt` |
| `XGRC_ENTRA_KEY_FILE` | `intune.key`, an RSA key without a password |
| `XGRC_ENTRA_CLOUD` | Optional: `global`, `us-government`, `us-defense`, or `china`. The default is `global` |

Good to know:

- **Somebody who enrolls a company laptop with the Company Portal makes it a personal one.** Change its ownership in Intune. XGRC shows how many computers were left out.
- The first request has only the number, the ownership, and the system of each device. Every other value comes from requests about company devices.
- Intune says "not encrypted" also while it doesn't know yet. A new laptop can take a day.
- Intune names the person who enrolled the laptop. If somebody else has it, record this in XGRC.
- Intune doesn't tell a laptop from a virtual machine.
- The certificate expires. Upload a new one before that, and replace both files.

## Jamf Pro

The collector uses the API of Jamf Pro 11.30. On an older server, it uses the version before that.

1. In Jamf Pro, open **Settings > System > API roles and clients**.
2. Create a role with only the privilege **Read Computers**.
3. Create a client with this role, turn it on, and generate a secret. Copy the secret to a file.

| Privilege | Why it is needed | What else it opens |
| --- | --- | --- |
| **Read Computers** | Lists the Macs | The whole inventory of each Mac, including its apps and local accounts. Jamf has nothing smaller |

Don't add **View Disk Encryption Recovery Key** or any privilege with **Create**, **Update**, or **Delete**.

| Variable | Value |
| --- | --- |
| `XGRC_DEVICES_PROVIDER` | `jamf` |
| `XGRC_JAMF_URL` | Address of Jamf Pro, such as `https://example.jamfcloud.com` |
| `XGRC_JAMF_CLIENT_ID` | Client ID |
| `XGRC_JAMF_CLIENT_SECRET_FILE` | File with the secret |

Good to know:

- A Mac sends its inventory once a week by default, so a repaired disk can take a week to show. `sudo jamf recon` sends it at once.
- **Jamf doesn't say that a Mac is private.** If you manage private ones, leave them out of Jamf Pro or don't connect it.

## Connect and start

Build the image from the repository root:

```shell
./gradlew :collector-devices:installDist
docker build -f collector-devices/src/main/docker/Dockerfile.jvm -t xgrc-collector-devices .
```

The container runs as user 185. Give it a directory with its files. This example is for Fleet:

```shell
sudo install -d -o 185 -g 0 -m 700 /etc/xgrc
sudo install -o 185 -g 0 -m 400 fleet-token /etc/xgrc/fleet-token
```

Write the settings of your tool to `/etc/xgrc/collector-fleet.env`:

```text
XGRC_KEY_FILE=/etc/xgrc/collector-fleet.key
XGRC_DEVICES_PROVIDER=fleet
XGRC_FLEET_URL=https://fleet.example.com
XGRC_FLEET_TOKEN_FILE=/etc/xgrc/fleet-token
XGRC_FLEET_SCREEN_LOCK_POLICY=12
```

Create an invitation for your tool in XGRC and save it as `invite.txt`. Then connect the collector:

```shell
sudo docker run --rm -i -v /etc/xgrc:/etc/xgrc --env-file /etc/xgrc/collector-fleet.env \
  xgrc-collector-devices enroll https://xgrc.example.com < invite.txt
```

At the end it prints the key ID of the server. Compare this ID with the one that XGRC shows. Then start the collector:

```shell
sudo docker run -d --name xgrc-collector-fleet --restart unless-stopped \
  --read-only --tmpfs /tmp --cap-drop ALL --security-opt no-new-privileges \
  -v /etc/xgrc:/etc/xgrc:ro --env-file /etc/xgrc/collector-fleet.env \
  xgrc-collector-devices
```

To read only once, add `once` at the end. The exit code is 0 when everything arrived.

After the first answer, [send the source for approval](../../docs/installation.md#connect-a-source). Until somebody approves it, its answers don't count. How XGRC finds the person of a laptop is on the page [People and accounts](../../docs/people.md#laptops).

| Variable | Value |
| --- | --- |
| `XGRC_KEY_FILE` | The collector's own signing key. The server address and the source ID are kept next to it |
| `XGRC_TRUST_CA_FILE` | Optional PEM file with a private certificate authority. It applies to the tool and to the XGRC server |
| `XGRC_HTTPS_PROXY` | Optional proxy, such as `http://proxy.example.com:3128`. It applies to both too |
| `XGRC_INTERVAL` | Time between two reads. The default is `PT6H` |

**Protect the signing key.** Whoever has it can work out the salts, and then check a guessed serial number against the evidence.

## If something is missing

The log has the reason. It never has a serial number, an address, or a token.

| Reason | What to do |
| --- | --- |
| `SIGN_IN_FAILED` | Check the token, or the client ID and the secret, certificate, or key |
| `HTTP_403` | The role or permission is missing, or its consent |
| `HTTP_400` | Intune: usually, the tenant has no license for Intune |
| `NO_COMPUTERS` | The tool doesn't list any laptop. Check what the collector may see, and the label |
| `OWNER_UNKNOWN` | Intune: set the ownership of some computers to **Corporate** or **Personal** |
| `DISK_ENCRYPTION_UNKNOWN`, `LAST_CONTACT_UNKNOWN` | The tool doesn't tell it for some laptops. Check them by hand |
| `SCREEN_LOCK_UNKNOWN`, `OS_RULE_UNKNOWN` | Fleet: your policy has no result for some laptops. Check that it covers their system |
| `CERTIFICATE_EXPIRED`, `CERTIFICATE_INVALID` | Intune: upload a new certificate, or use the key that belongs to it |
| `LIST_CUT_OFF`, `LIST_KEEPS_CHANGING`, `READ_TIMEOUT` | The next read usually works |
| Any other | The tool didn't answer as expected. `HTTP_` has the status of its answer, and a name such as `ConnectException` means that the connection failed |
