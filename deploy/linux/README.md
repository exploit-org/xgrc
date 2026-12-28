# Linux collector

Use this page to connect Linux servers to XGRC. The collector runs on a virtual or physical machine and reports the settings of the SSH server and the state of the clock. It also checks whether local disks are encrypted, and recognizes the machine of AWS, Google Cloud, Azure, or Oracle Cloud below the host. Install it on every host that belongs to the audit.

It needs systemd. Don't run it in a container: it would describe the container and not the host.

## Install

Build an archive with the collector and its own Java runtime. You need Docker for this step only, on any machine:

```shell
./gradlew :collector-linux:installDist
docker build --platform linux/amd64 -f deploy/linux/bundle.Dockerfile --output build/bundle .
```

Use `linux/arm64` for ARM hosts. The archive is about 21 MB. It has everything the host needs, so a machine without internet access is installed in the same way: copy the archive to it.

On the host, as root:

```shell
useradd --system --no-create-home --home-dir /nonexistent --shell /usr/sbin/nologin xgrc-collector

mkdir -p /opt/xgrc
tar -xzf collector-linux.tar.gz -C /opt/xgrc
cd /opt/xgrc/collector-linux

install -d -m 700 /etc/xgrc
install -m 600 systemd/collector-linux.env.example /etc/xgrc/collector-linux.env
install -m 644 systemd/xgrc-collector-linux.service systemd/xgrc-collector-linux.timer /etc/systemd/system/
```

Create an invitation on the server, with one source ID for each host. Then connect the host with the address of your server:

```shell
XGRC_KEY_FILE=/etc/xgrc/collector-linux.key \
  jre/bin/java -cp 'lib/*' org.exploit.xgrc.collector.linux.Application enroll https://xgrc.example.com
```

Paste the code of the invitation at the prompt. The code works once and for one hour. The command creates the signing key and registers its public part. At the end it prints the key ID of the server. Compare this ID with the one that XGRC shows. After the first answer, send the source for approval in XGRC. Until somebody approves it, its answers don't count.

Read once, look at the result, and turn on the timer:

```shell
systemctl daemon-reload
systemctl start xgrc-collector-linux.service
journalctl -u xgrc-collector-linux.service
systemctl enable --now xgrc-collector-linux.timer
```

The timer starts the collector every six hours, and the process ends after each read.

The host needs an HTTPS connection to the XGRC server. For an internal network, set `XGRC_TRUST_CA_FILE` to your certificate authority, or `XGRC_HTTPS_PROXY` to a proxy. Set them in `/etc/xgrc/collector-linux.env` and also for the `enroll` command.

## Permissions

The service runs as the user `xgrc-collector` with one capability, `CAP_DAC_READ_SEARCH`. It allows reading any file and nothing else. `sshd -T` needs it, because the host keys, and on some distributions `sshd_config`, belong to root alone.

| Alternative | Why it isn't used |
| --- | --- |
| No privileges | `sshd -T` stops, because it can't read the host keys |
| Root without capabilities | It can still give orders to systemd over D-Bus |
| Access lists on the host keys | `sshd` ignores a key that others can read, and the host loses SSH access |

The unit limits the capability:

- The whole filesystem is read-only.
- Home directories, `/etc/shadow`, `/etc/gshadow`, and the sudo rules are hidden.
- The process can't gain other privileges, load modules, or create namespaces.

The process can still read other files of root. To hide more, such as database files, add a drop-in with `InaccessiblePaths=`. To limit the network, add `IPAddressDeny=any` and `IPAddressAllow=` with the address of the server.

The collector starts two programs, `sshd` and `timedatectl`, by their absolute paths. It passes fixed arguments and never uses a shell.

## Name of the host

A host is one asset. Its name is the host name of the running system, as `hostname` prints it. The collector refuses to report a host that is still called `localhost`, because nobody could tell which one it is. The log then shows `HOSTNAME_NOT_SET`. Set a name with `hostnamectl set-hostname db-1`.

The identity is `linux:<source>/<host name>`, such as `linux:linux-db-1/db-1`. The same host name in another source is another asset.

**Changed host name.** The host becomes a new asset without a system, unless a system includes the whole source. The answers under the old name become outdated, but the server still shows them. After a rename, revoke the source and connect the host again as a new one. A machine in a cloud that the collector recognizes stays the same asset, if the cloud is connected too.

**Cloned machine.** A clone has the signing key of the original, so both send answers as one source. With different host names they appear as two hosts of this source. With the same host name they look like one host, and each new answer replaces the one of the other machine. Delete `/etc/xgrc/collector-linux.key*` before you create an image. Then connect every new machine separately.

## Servers in a cloud

A cloud and this collector can see the same server. To make it one asset, the collector reports the ID of the machine.

In AWS, it reads two values of the firmware in `/sys/devices/virtual/dmi/id`: the vendor in `sys_vendor` and the [instance ID](https://docs.aws.amazon.com/AWSEC2/latest/UserGuide/identify_ec2_instances.html) in `board_asset_tag`. The ID counts only if the vendor is exactly `Amazon EC2` and the value is exactly an instance ID.

In Google Cloud, the ID is in the file `/etc/google_instance_id`, which Google's guest agent writes. The file counts only if `product_name` in the firmware is exactly `Google Compute Engine`. In Azure, the ID is in `product_uuid`. It counts only if `chassis_asset_tag` has the value that Microsoft puts into every machine of Azure.

In Oracle Cloud, the collector reads `/run/cloud-init/.instance-id`. `cloud-init` writes this file at the start of the machine. It counts only if `chassis_asset_tag` is exactly `OracleCloud.com` and the content is the OCID of an instance. The directory is in memory, so a copied machine never shows the ID of the original.

The collector never contacts the metadata service of the cloud, because that service also gives out the credentials of the machine.

| Machine | Result |
| --- | --- |
| EC2 on the Nitro system | Instance ID, and one asset with the view of AWS |
| EC2 without Nitro, such as `t2` and `m4` | The firmware has no ID. The host and the instance are two assets, and EBS volumes aren't recognized |
| Google Cloud | ID of the machine, and one asset with the view of Google Cloud. Without the guest agent, two assets |
| Azure | ID of the machine, and one asset with the view of Azure |
| Oracle Cloud | ID of the machine, and one asset with the view of Oracle Cloud. Without `cloud-init`, two assets |
| Another cloud | The name of the vendor, without an ID. The host and the machine are two assets |
| Physical machine | The name of the manufacturer, or nothing if there is no such table |

Whoever controls the firmware of a virtual machine can write the ID of another instance there. In that case, tell XGRC that the two assets are different things.

## Contents of the answer

**SSH.** The collector reports what `sshd -T` prints: the settings from the files, with all defaults. If someone changed the files and didn't reload `sshd`, the running server can differ. Options on the command line of the running `sshd` aren't visible either.

`sshd -T` prints only the global settings. The collector also reads the configuration files and looks for `Match` blocks. If one sets `PasswordAuthentication`, `KbdInteractiveAuthentication`, or `PermitRootLogin` to anything but `no`, the answer is marked as incomplete, because it depends on who connects.

A host without `sshd` gives an incomplete answer too.

**Disks.** A filesystem counts as encrypted when every disk below it is behind LUKS or another encrypting device of `cryptsetup`. The collector follows LVM, RAID, and `btrfs` down to every disk, and one plain disk makes the filesystem unencrypted.

- **EBS volumes.** On a recognized EC2 instance, the collector reports the provider `aws-ebs` if every disk below the filesystem is an EBS volume. A disk is an EBS volume if its [model and serial number](https://docs.aws.amazon.com/ebs/latest/userguide/identify-nvme-ebs-device.html) say so. The host can't see whether AWS encrypts it. Such a disk is judged only if the AWS account is connected too. Until then, the host has nothing to check here.
- **Disks inside an EC2 instance.** The provider is `aws-instance-store` if every disk has the model `Amazon EC2 NVMe Instance Storage`. [AWS states](https://docs.aws.amazon.com/AWSEC2/latest/UserGuide/ssd-instance-store.html) that it always encrypts these disks and that nobody can turn this off. The collector doesn't measure it, so the source of this statement is AWS.
- **Disks of Google Cloud.** On a recognized machine, the provider is `google-disk` if every disk is one of Google. Google encrypts all of them, and nobody can turn it off.
- **Disks of Azure.** The provider is `azure-disk` for managed disks, which [Azure always encrypts](https://learn.microsoft.com/en-us/azure/virtual-machines/disk-encryption-overview), and for [local NVMe disks](https://learn.microsoft.com/en-us/azure/virtual-machines/enable-nvme-temp-faqs), which encrypt themselves. The collector uses the signs of [azure-vm-utils](https://github.com/Azure/azure-vm-utils) from Microsoft: the model for NVMe, and the controller with the disk number for SCSI.
- **Temporary disks of Azure.** The provider is `azure-temporary-disk`. Azure encrypts them only on machines of version 5 or later, or with encryption at host. The Azure source judges it, because the host can't see that. A system disk inside the physical server looks like a managed one from inside, and the Azure source judges that one too. Connect Azure for these answers.
- **Volumes of Oracle Cloud.** The provider is `oracle-volume` if every disk has the vendor `ORACLE` and the model `BlockVolume`. [Oracle always encrypts them](https://docs.oracle.com/en-us/iaas/Content/Block/Concepts/blockvolumeencryption.htm).
- **Other disks in Azure and Oracle Cloud.** The provider is `other-cloud-disk`, and the check fails without LUKS. Such a disk is often a local NVMe disk of Oracle, which [Oracle doesn't encrypt](https://docs.oracle.com/en-us/iaas/Content/Compute/References/nvmedeviceinformation.htm). The advice is to move the data and not to reinstall the server.
- **LUKS on top of these disks still counts.** The check then passes with the evidence of the host.
- **Other encryption below the operating system is invisible to the host.** This includes disks of clouds that this page doesn't name, EBS on instances without Nitro, disks that a hypervisor encrypts, and self-encrypting drives. The collector reports them as not encrypted, and the check shows them as broken. The same happens when one filesystem uses disks of both AWS kinds.
- Each filesystem is listed once with its main mount point. Only `/boot`, mounts below it, and the EFI partition in `/efi` may stay unencrypted. If a filesystem is also mounted anywhere else, the collector reports the other place, so data can't get this exemption through a second mount.
- A mounted image file is as safe as the filesystem that holds it. If the collector can't find the file, the answer is marked as incomplete. This happens with images in home directories and `/tmp`, which are hidden from the service, and with images on network filesystems.
- Virtual filesystems, network filesystems, and swap are left out.
- ZFS and `bcachefs` aren't supported. With one of them, the answer is marked as incomplete.

**Clock.** The collector reports the property `NTPSynchronized` of `timedatectl`. The kernel sets it for `chrony`, `ntpd`, and `systemd-timesyncd`.
