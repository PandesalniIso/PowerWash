# Composer installation and troubleshooting

PowerWash uses Composer to install its PHP dependencies, including Dompdf, Carbon, and Phinx. Install the Composer application once on each desktop, then run `composer install` inside the PowerWash project.

## Install Composer on Windows

1. Check that XAMPP is installed and `C:\xampp\php\php.exe` exists. PowerWash requires compatible 64-bit PHP 8.2 or newer.
2. Download [Composer-Setup.exe](https://getcomposer.org/Composer-Setup.exe) from the official Composer website.
3. Run the installer. When it asks for PHP, select `C:\xampp\php\php.exe`.
4. Complete installation, then close and reopen the terminal and VS Code. Restart Windows if the command is still unavailable after reopening them.
5. Open PowerShell and check:

```powershell
composer --version
```

A version number confirms the Composer command is available. The [official Windows instructions](https://getcomposer.org/doc/00-intro.md#installation-windows) explain the installer and PATH setup.

## Use the correct PHP and terminal

Choose the block for your terminal. Enter commands separately.

### VS Code PowerShell

The prompt usually starts with `PS`.

```powershell
cd "C:\xampp\htdocs\powerwash"
$env:Path = "C:\xampp\php;" + $env:Path
where.exe php
php --version
php --ini
composer --version
```

### XAMPP Shell or Windows Command Prompt

```bat
cd /d "C:\xampp\htdocs\powerwash"
set "PATH=C:\xampp\php;%PATH%"
where php
php --version
php --ini
composer --version
```

The PATH change above lasts for that terminal session. `where` should list XAMPP's PHP first. `php --ini` identifies the configuration used by command-line PHP.

A prompt showing `php >` is PHP's interactive shell. Exit it and open PowerShell or XAMPP Shell for these commands.

## Enable the required extensions

Open the loaded `php.ini` shown by `php --ini`, normally `C:\xampp\php\php.ini`. Find the existing extension entries and remove their leading semicolons where needed:

```ini
extension=gd
extension=mbstring
extension=pdo_mysql
extension=fileinfo
extension=zip
```

DOM must also be available. Use `php --ri dom` to check it; do not add a DLL declaration for an extension already compiled into PHP. Avoid duplicate extension entries. Files named `php.ini-development` and `php.ini-production` are templates, so editing them does not change the loaded configuration.

Save the file and check:

```powershell
php --ri dom
php --ri gd
php --ri mbstring
php --ri pdo_mysql
php --ri fileinfo
php --ri zip
```

New command-line PHP processes load the saved settings. Stop and start Apache in XAMPP so the website also uses the changes.

## Install the project packages

From `C:\xampp\htdocs\powerwash`, run:

```powershell
composer install
composer check-platform-reqs
```

Wait for installation to finish without errors and for the platform checks to pass. The project should then contain `vendor/autoload.php` and `vendor/bin/phinx`.

Composer uses the versions in `composer.lock` and downloads package files into `vendor`. Keep `composer.json` and `composer.lock` together in the project root. The team commits both files and leaves `vendor` out of Git.

On an already installed copy, another `composer install` applies whatever changes are needed to match the lockfile. Packages already present at the required versions normally remain in place. A changed lockfile can require package additions, upgrades, downgrades, or removals, including supporting dependencies.

`composer check-platform-reqs` checks the real PHP version and extensions. It does not download packages, create the database, or apply migrations. See [Composer's basic usage](https://getcomposer.org/doc/01-basic-usage.md) and [command reference](https://getcomposer.org/doc/03-cli.md).

## Common errors

| Message or symptom | What to do |
| --- | --- |
| `composer is not recognized` or `The term 'composer' is not recognized` | Install Composer, then reopen the terminal and VS Code. Restart Windows if needed. Check `where.exe composer` in PowerShell. If nothing is found, repair the installation and its PATH entry. |
| `php is not recognized` | Set the terminal's PATH using the appropriate block above, or use the full XAMPP PHP path. |
| `Composer could not find a composer.json file` | Change to the project root. Check that `composer.json` is directly inside `powerwash`, rather than a second nested folder. |
| PHP version requirement is not met | Check `where.exe php` and `php --version`. Use compatible PHP 8.2 or newer and run the platform check against the installed packages. |
| `ext-gd`, `ext-mbstring`, or another extension is missing | Edit the `php.ini` reported by `php --ini`, enable the named extension, verify it with `php --ri`, then rerun installation. |
| `The zip extension and unzip/7z commands are both missing` | Enable ZIP in the loaded PHP configuration, check `php --ri zip`, then rerun `composer install`. |
| `Your lock file does not contain a compatible set of packages` | Read the following lines for the actual PHP or extension mismatch. Fix that requirement first and retry with the team's lockfile. |
| A required package is missing from the lockfile, or JSON and lockfile do not match | Obtain the matching `composer.json` and `composer.lock` from the same team revision. If you intentionally changed dependencies, resolve and test that change before sharing the updated pair. |
| `Failed opening required ... vendor/autoload.php` | Complete `composer install` successfully from the project root before opening PowerWash or running its database tools. |
| `Could not open input file: vendor/bin/phinx` | Check your current folder and finish package installation. Confirm `vendor/bin/phinx` exists. |
| `Unexpected token` when executing a quoted PHP path in PowerShell | Put `&` before the executable path, as shown below. |
| `The filename, directory name, or volume label syntax is incorrect` after a PATH command | Check your terminal. `$env:Path` is PowerShell syntax; `set "PATH=..."` is CMD syntax. |
| `No vendor dir present, checking platform requirements from the lock file` | A requirements check does not complete installation. Run `composer install` and resolve its errors. |
| Downloads time out or report a connection error | Check the connection or proxy settings, run `composer diagnose`, and retry. For a suspected corrupt cached archive, run `composer clear-cache` before retrying installation. |
| HTTPS or certificate verification fails | Check the system date and the certificate/proxy information reported by `composer diagnose -vvv`. Correct the local trust or proxy configuration before retrying. Keep certificate verification enabled. |

Do not use `--ignore-platform-reqs` to bypass missing project requirements. Avoid deleting `composer.lock` or running an unrestricted `composer update` as a routine installation fix; either can change the package versions used by the team.

If an error remains, collect the output from:

```powershell
where.exe php
php --version
php --ini
composer --version
composer diagnose
composer install -vvv
```

Remove local credentials, private tokens, and authenticated URLs before sharing diagnostic output. Composer's [troubleshooting guide](https://getcomposer.org/doc/articles/troubleshooting.md) covers further download and configuration problems.

## Run Phinx after installation

On a fresh database, complete the PHP installer and older baseline upgrades in [the README](README.md) first. Composer installs Phinx but does not create the PowerWash database.

For a database with that baseline ready, use PowerShell:

```powershell
& "C:\xampp\php\php.exe" "vendor\bin\phinx" migrate
& "C:\xampp\php\php.exe" "vendor\bin\phinx" status
```

In XAMPP Shell or CMD:

```bat
"C:\xampp\php\php.exe" "vendor\bin\phinx" migrate
"C:\xampp\php\php.exe" "vendor\bin\phinx" status
```

When `php` is already configured in PATH, both terminals also accept:

```text
php vendor/bin/phinx migrate
php vendor/bin/phinx status
```

| Phinx output | Meaning or next step |
| --- | --- |
| Migration status is `up` | The migration has been recorded as applied to this database. |
| Migration status is `down` | The migration is pending. Run `migrate` after meeting its prerequisites. |
| Defaulting to environment `powerwash` | Phinx selected the default environment from `phinx.php`. Confirm its database settings point to the intended local database. |
| Baseline, forecast table, or earlier demo setup is missing | Complete the relevant initial steps in the README. Reinstalling Composer will not supply missing database tables or demo markers. |
| Database connection refused | Start MySQL and check the configured host and port. |
| Database access denied | Check the database username/password and any overriding `PW_DB_*` environment settings. |

## Add a package yourself

From the project root, use Composer's `require` command with the package name you have chosen. For example, this is the command pattern; replace the placeholder before running it:

```text
composer require vendor/package-name
```

Composer updates `composer.json`, resolves compatible versions, updates `composer.lock`, and installs the package and its dependencies. You still need to write the PHP code that uses the package.

Test the change, then commit both Composer files with the related code. Teammates pull those files and run `composer install`. Use `composer require --dev vendor/package-name` for a development-only tool.

## Recognize a successful installation

Composer finishes without errors, generates the autoload files, and the platform requirements pass. `Nothing to install, update or remove` is normal when the installed packages already match. A funding message is informational.

Return to the README to finish database setup and open the application.
