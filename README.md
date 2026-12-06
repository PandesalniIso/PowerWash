# PowerWash

**WASH: A Web-Based Point-of-Sale System with Stock Monitoring, Sales Forecasting, and Branch-Based Reporting for Power Wash** supports daily sales and inventory work across Power Wash branches. It records customer orders and payments, monitors stock, and provides sales comparisons, forecasts, and reports. The system uses native PHP, MySQL/MariaDB, HTML, CSS, and JavaScript, with Python for forecast generation.

The demonstration database contains synthetic customer, transaction, payment, and forecast data so the team can test the system and demonstrate its functions. These records do not represent actual customer activity or business results.

## Local requirements

| Requirement | Purpose |
| --- | --- |
| XAMPP with compatible 64-bit PHP 8.2 or newer | Apache serves the application; MySQL/MariaDB stores its data. |
| Composer 2 | Installs the PHP packages recorded in `composer.lock`. |
| PHP extensions | DOM, GD, mbstring, PDO MySQL, and fileinfo must be available. Enable ZIP for package extraction. |
| Complete project files | Include `Assets`, the numbered SQL files in `database`, the `tools` folder, and `storage/v7_demo_data.json`. A patch ZIP alone is not a full installation. |
| Internet connection | Needed to download dependencies. |
| Python 3 and pip | Needed when generating or refreshing forecasts with the Python script. Saved forecasts can be viewed without running Python. |

## Install on a new desktop

These steps use Windows PowerShell and the standard XAMPP location. Run each command separately and continue only after it succeeds.

### 1. Download the repository

On this repository page, click **Code**, then **Download ZIP**. Save the ZIP to your computer.

### 2. Create the project folder

Open your XAMPP installation folder, then open `htdocs`. Create a folder named `powerwash` inside it:

```text
C:\xampp\htdocs\powerwash
```

Extract the downloaded ZIP. Open its extracted project folder and copy the contents into the new `powerwash` folder. Files such as `index.php`, `composer.json`, `composer.lock`, and `phinx.php` should sit directly inside `powerwash`, alongside the numbered module folders. Avoid an extra `PowerWash-main` or `powerwash` folder inside it.

### 3. Start MySQL and configure the connection

Start MySQL in the XAMPP Control Panel. In PowerShell, open the project folder and make XAMPP's PHP available in the current terminal:

```powershell
cd "C:\xampp\htdocs\powerwash"
$env:Path = "C:\xampp\php;" + $env:Path
```

Create the local configuration if it is missing:

```powershell
if (!(Test-Path "config/database.php")) { Copy-Item "config/database.example.php" "config/database.php" }
```

Review `config/database.php` before continuing:

| Setting | Standard local value |
| --- | --- |
| Host | `127.0.0.1` |
| Port | `3306` |
| Database | `powerwash` |
| User | `root` |
| Password | Empty only if the local MySQL account has no password. |

Use the credentials and port configured on that desktop. Keep the database name `powerwash` for the bundled initial import.

Generate local environment settings:

```powershell
php tools/setup_env.php
```

This creates `.env` from the local configuration and keeps an existing `.env`. If one already exists, check its `PW_DB_*` values as well. Server environment variables take precedence over `.env`, and `.env` takes precedence over the PHP configuration. Keep local credentials out of Git.

### 4. Install the PHP dependencies

Install Composer once on the desktop, selecting `C:\xampp\php\php.exe` in its Windows installer. Then open a new PowerShell terminal:

```powershell
cd "C:\xampp\htdocs\powerwash"
$env:Path = "C:\xampp\php;" + $env:Path
php --version
composer --version
composer install
composer check-platform-reqs
```

`composer install` reads the project's lockfile and installs its packages into `vendor`. It also installs Phinx. No separate Phinx installer is required. `composer check-platform-reqs` checks the actual PHP environment; it does not install packages.

For Composer installation and common errors, see [Composer installation and troubleshooting](COMPOSER_TROUBLESHOOTING.md).

### 5. Create and populate the database

Use this section for a fresh installation from the bundled SQL files. The importer creates the database and imports its tables and data. It refuses to overwrite a database that already contains tables.

```powershell
php tools/import.php
php tools/verify.php
```

Wait for `Import completed`. Run verification immediately after importing, before later demo upgrades change the original installation counts.

The importer automatically runs the older upgrades through V5. Complete the remaining baseline setup:

```powershell
php tools/upgrade_v6.php
php tools/create_sales_forecast_table.php
php tools/upgrade_demo_v7.php
```

The V6 script includes the Customer Management upgrade. The last command checks whether the database matches the expected demo dataset without applying the V7 import. After that check passes, run:

```powershell
php tools/upgrade_demo_v7.php --apply
php tools/upgrade_v7_labels.php
```

If a check fails, stop and resolve its message. These demo upgrades expect the bundled dataset and are not a general importer for a different business database.

### 6. Apply the Phinx migrations

**After the initial PHP setup, use this unified command for database migrations:**

```powershell
php vendor/bin/phinx migrate
```

Check the result:

```powershell
php vendor/bin/phinx status
```

Phinx reads `phinx.php`, runs pending files from `database/migrations`, and records completed migrations in `phinxlog`. The initial PHP installer and older baseline scripts are still required when rebuilding from the original SQL. Phinx applies the later changes to the same database.

A project with all V9 patches applied contains these five migrations:

| Migration | Purpose |
| --- | --- |
| `20261203000000` | Verify the existing database baseline. |
| `20261203000100` | Extend the synthetic demonstration data and saved forecasts. |
| `20261203010000` | Add branch-based order and account identifiers. |
| `20261203020000` | Convert historical order numbers and related references. |
| `20261206000000` | Add the two Stock Manager demonstration accounts. |

All included migrations should show `up`. The repository's V8 commit contains the first four; the V9 patch adds the fifth. If only four appear, check that the V9 migration file has been copied into the project.

### 7. Open PowerWash

Start Apache, then open:

```text
http://localhost/powerwash/
```

Sign in using the team's account reference. Owner/Admin use the Admin portal; Cashiers and Stock Managers use Staff. Login accepts account email or phone and password.

Refresh with `Ctrl + Shift + R` after copying patch files. Confirm that the assigned branch, transactions, stock, and report download load correctly for the signed-in role.

## Update an existing installation

Export the database through phpMyAdmin and back up the project before applying an update. Close PowerWash tabs and pause new transactions while replacing files or migrating.

Pull or copy the updated source, preserving local settings, uploads, and assets. For an installation whose initial setup and V6/V7 baseline are already complete, run:

```powershell
cd "C:\xampp\htdocs\powerwash"
$env:Path = "C:\xampp\php;" + $env:Path
composer install
composer check-platform-reqs
php vendor/bin/phinx migrate
php vendor/bin/phinx status
```

Composer brings installed packages into line with the lockfile. Phinx skips completed migrations. Repeating these commands does not reimport the original database or duplicate completed demo migrations.

Each desktop with a separate local database runs its own migration. For a shared database, one successful run updates that database for everyone. An older installation that has not completed V6/V7 must finish its missing baseline steps before Phinx.

Do not run `tools/import.php` against an existing installation. A restored team backup that already includes the baseline and migration history can proceed directly to the update commands after local configuration is prepared.

The later V9 interface patches contain application and interface changes only. They add no Composer dependencies or database migrations; copying those patches and refreshing the browser is sufficient when V9 is already installed.

## Refresh the sales forecasts

The application reads saved forecasts. The Python script runs separately when the team wants to regenerate them, rather than whenever Apache or MySQL starts.

With Python installed, run these commands in PowerShell from the project root:

```powershell
py -m venv "machine learning\.venv"
& ".\machine learning\.venv\Scripts\python.exe" -m pip install -r "machine learning\requirements.txt"
& ".\machine learning\.venv\Scripts\python.exe" "machine learning\update_forecasts.py"
```

Create the virtual environment and install its requirements once, or again when rebuilding it or changing its dependencies. Later refreshes need only the final command. The script reads the local `.env` database settings and asks for `YES` before replacing future forecasts. Review that prompt before continuing.

Python packages are installed through pip, separately from Composer.

## Patch history

### V1

- Introduced the PHP/MySQL backend and original database import.
- Added authenticated page access and database-backed orders, stock, and activity records.

### V3

- Added database indexes and loading states.
- Refined transaction navigation, charts, and stock-alert presentation.

### V4

- Updated branch and category naming, order history, and stock-aware POS controls.
- Later patches consolidated customer records and refined Activity Log details and search ordering.

### V5

- Added email/phone login and local environment configuration.
- Updated laundry-type settings, receipt details, and employee search.
- Later patches refined dashboard transactions, chart markers, receipt navigation, and included-supply details.

### V6

- Added the checkout payment, review, and saved-receipt flow with recovery for interrupted checkouts.
- Introduced Customer Management and refined archived-record handling and account session controls.
- Later patches improved pagination, customer dialogs, laundry-type settings, category icons, and responsive layouts.

### V7

- Integrated Sales Overview and restricted its APIs to authorized management accounts.
- Added dashboard loading recovery, clearer search fields, and demo-data updates.
- Later patches added GCash QR previews, downloadable Sales Reports, report-layout fixes, and record-label updates.

### V8

- Added Composer dependencies, Dompdf report export, Carbon date handling, and Phinx migration tracking.
- Set image uploads to 5 MB and extended the synthetic demonstration data.
- Later patches added role/branch account codes, branch-prefixed order numbers, and historical number conversion.
- Interface patches adjusted tables, employee ID/email hover, activity markers, and the compact customer edit form.

### V9

- Added branded 403/404 pages and two branch-assigned Stock Manager demonstration accounts.
- Dashboard patches limited the stock preview to six items and aligned the lower Stock Manager cards.
- Session patches added inactivity notices before automatic sign-out.
- Employee interface patches made assigned-branch labels visible during initial loading, simplified stock forms, and matched error-page branding to the regular header.
- Transaction and profile patches increased the main listing to six records, restricted the Transaction Actions section to management, and adjusted employee-profile width for long emails.
- Sales Overview patches smoothed the branch dropdown's opening and closing motion.

Use the setup or update procedure above when installing these changes. The patch history is a record of the releases.
