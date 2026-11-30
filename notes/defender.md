# Defender, and why three releases in a row were unusable

Short version: an unsigned app that installs scheduled tasks and loads a kernel
driver reads as malware to Windows Defender's behaviour model. Two separate
detections, both legitimate complaints about the design, both fixed by moving the
work somewhere the user can see it.

## What happened

| version | what went wrong | what it was |
|---|---|---|
| 0.6.6 | would not start: "entry point TaskDialogIndirect not found" | the CI build had no Windows manifest, so it bound comctl32 v5 |
| 0.6.7 | quarantined on download, app removed after install | the package carried `WinDivert64.sys`, a kernel driver |
| 0.6.8 | quarantined on download | `Behavior:Win32/Persistence.A!ml` |

Each fix was necessary and none was sufficient on its own.

## The two real causes

1. **A kernel driver inside an unsigned installer.** Defender treats a package
   that drops and loads a driver as malicious by design, because that is what
   malware does. The driver is now fetched by setup, from its own release, with
   its Authenticode signature checked before it is kept.

2. **Persistence installed silently at install time.** The NSIS installer spawned
   `--setup-helper` hidden and elevated, and that pass registers scheduled tasks.
   `Behavior:Win32/Persistence.A!ml` is precisely that pattern. The installer now
   registers nothing; the helper is registered the first time somebody presses
   connect, with the prompt in front of them.

## What is still true

The build is unsigned. SignPath is wired into `signed-release.yml` and skipped on
every run because the secrets are not set (`notes/code-signing.md`). Untrusted
binaries will keep getting heuristics pointed at them: signing is the durable fix,
and it also stops SmartScreen.

If a detection comes back, the file is a false positive and should be reported,
not worked around. The submission text below is what to send.

## False-positive report

<https://www.microsoft.com/en-us/wdsi/filesubmission> then "I believe this file
is incorrectly detected" (software developer).

> QuotaVPN is a personal VPN client. The installer was detected as
> Behavior:Win32/Persistence.A!ml. That behaviour is the product's own privileged
> helper: it registers one scheduled task so the tunnel can create its virtual
> adapter without asking for administrator on every connection. The same code
> ships in every build and the helper is started by the user pressing connect, in
> the app, with a Windows prompt. No third-party software is installed, nothing
> is hidden from the user, and the packet driver it downloads is the official
> WinDivert release with a verified Authenticode signature.
>
> Version: 0.6.9, installer SHA256 bf78939cce8ae1a48ec5fca2662539d016ba1c1e12fb65e89b79ea77168b0906
>
> Please re-evaluate: this is a false positive on a signed-out build of a
> legitimate VPN client.


## SignPath is gone

The workflow no longer has a signing provider. SignPath needed an application that
was never approved, its steps never ran, and the configuration sat in the file
pretending there was a path to a signature. All of it is removed: the steps, the
presence flag, the artifact configuration, the notes, and the repository variables.

Every release before 0.7.6 was unsigned. From 0.7.6 the app, the bundled engine and the
installer are signed with the local `CN=YousefMohiey` certificate. That certificate is
trusted only on the build PC, so other machines still see an untrusted publisher:
SmartScreen warns and Defender's behaviour model can still quarantine the installer.
A trusted CA certificate remains the durable fix.

## 0.7.6 stable: Bearfoos.A!ml

The 0.7.6 installer is detected by Defender as `Trojan:Win32/Bearfoos.A!ml` on some
machines. It is a false positive on the locally signed NSIS package, not a malicious
file. The update fails because Defender quarantines the downloaded setup before it
can run, and the updater then reports a generic failure.

The release installer is:

- Name: `QuotaVPN_0.7.6_x64-setup.exe`
- SHA-256: `8C29BAF552C45269B910B8546512B60643BD4909B8F0AEA9ABD73BAF7512CA26`
- Authenticode: Valid, `CN=YousefMohiey` (not trusted on the friend's PC)
- Updater signature: valid for the same file

Verify before allowing it:

```powershell
Get-FileHash .\QuotaVPN_0.7.6_x64-setup.exe -Algorithm SHA256
Get-AuthenticodeSignature .\QuotaVPN_0.7.6_x64-setup.exe |
  Format-List Status,@{n='Subject';e={$_.SignerCertificate.Subject}}
```

If the hash matches, open Windows Security, Protection history, select the
`Trojan:Win32/Bearfoos.A!ml` entry and choose **Allow on device**. If it was
quarantined, restore it first. Then run the installer, or press Check for updates
again. Do not disable Defender globally; allow the one file.

The false-positive submission for this build:

<https://www.microsoft.com/en-us/wdsi/filesubmission> then "I believe this file
is incorrectly detected" (software developer).

> QuotaVPN is a personal VPN client for Windows. The 0.7.6 installer is detected
> as Trojan:Win32/Bearfoos.A!ml. The installer is signed with the project's local
> code-signing certificate (CN=YousefMohiey), contains the app, the signed
> QuotaSpace engine and the TAP-Windows6 adapter payload used by Spaces, and
> fetches Npcap separately through its own signed installer. It registers no
> scheduled task at install time and nothing runs hidden; the user starts the
> tunnel and the space directly in the app. No third-party software is bundled.
>
> Version: 0.7.6, installer SHA256
> 8C29BAF552C45269B910B8546512B60643BD4909B8F0AEA9ABD73BAF7512CA26
>
> Please re-evaluate: this is a false positive on a signed build of a legitimate
> VPN client.

The durable fix is a trusted code-signing certificate. Until then, every new
installer can pick up the same heuristic and needs its own submission.

