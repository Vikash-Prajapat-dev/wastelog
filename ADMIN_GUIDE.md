# WasteLog: administrator's guide

For the person who installs WasteLog and looks after it in a hospital or clinic.

WasteLog is a record-keeping aid. It does not file anything with the pollution
control board. Check every report against your own state's current Form IV.

## 1. What you need

- One computer that stays on, with 2 GB of free memory: Windows or Mac with
  Docker Desktop, or Linux with Docker and Docker Compose.
- Git, to download WasteLog and to update it.
- A network that the ward phones and the computer are both on.

## 2. Install

```
git clone <address of the WasteLog repository> wastelog
cd wastelog
cp .env.example .env
```

Open `.env` and set these **before the first start**:

| Setting | What to put |
|---|---|
| `POSTGRES_PASSWORD` | A new password, letters and numbers only. The database keeps the one it was first created with. |
| `APP_URL` | The address staff will use, for example `http://192.168.1.10:3010`. The QR stickers contain it. |
| `BACKUP_PASSPHRASE` | A long phrase. Without it **no backup is made**. Write it down and keep it away from this computer. |

Then start it (the first start takes several minutes):

```
docker compose up -d --build
```

Also:

- Give the computer a fixed address on your network, so that the printed
  stickers keep working.
- Allow incoming connections on port 3010 in its firewall.
- Never load the demo data into a real register. Waste entries cannot be deleted.

## 3. First set-up

Open the address from `APP_URL`. Do the set-up screen straight away: whoever
opens a new install first becomes its admin.

Then, in this order:

1. **Hospital**: address, number of beds, authorisation number and its expiry,
   treatment facility operator, storage limit and how long to keep records.
2. **Wards**: add every ward, theatre, lab and other place that produces waste.
3. **Wards**, then **Print QR stickers**: print the sheet and stick each code
   near that ward's bins.
4. **Categories**: check the colours and their Hindi and English names.
5. **Users**: add the staff. Each signs in with a phone number and a password.

Add a second admin. There is no "forgot password" link, so another admin has to
reset a lost password.

| Role | What they can do |
|---|---|
| Ward staff | Log waste and sign off shifts for their own ward; report incidents |
| BMW officer | Correct entries; record storage, pick-ups, incidents and training; reports |
| Admin | Hospital, wards, categories, users and audit log; can also log waste, record storage and view reports |

## 4. Daily work

- **Log waste**: scan the ward's sticker (or open WasteLog), tap the bag colour,
  type the weight in kg and save.
- **Today**: check the day's entries and press **Sign off** at the end of a shift.
- **Mistakes**: open the entry, choose **Correct this entry**, give the reason.
  Enter a weight of 0 to cancel it. Nothing is ever edited or deleted: the old
  record stays, marked as replaced.
- **Storage**: weigh what is left in the store at the end of the day. WasteLog
  warns when waste has been kept longer than your limit.
- **Pick-ups**: weigh what the collector takes, **Sign and save manifest**, and
  print the manifest if the collector wants a copy. The screen shows the
  difference from what was logged.
- **Incidents**: needle-stick injuries, spills and wrong-bin errors. Use a staff
  ID. Never write a patient's name or details.
- **Training**: date, topic, trainer and number trained.

## 5. The annual report

1. Open **Annual report** and choose the year (usually last year).
2. Fill in **Details**: the Form IV items that cannot be worked out from the
   daily records.
3. Compare the screen with your state's current form.
4. Print it, have the head of the institution sign it, and submit it yourself.
5. **Download CSV** to keep the figures. Its `counted_grams` column holds what
   counts towards the totals, in grams, after corrections.

## 6. Backups

With `BACKUP_PASSPHRASE` set, an encrypted copy of the database is written to
the `backups` folder every night and kept for 14 days. The **Audit log** screen
shows when the last one was made. Look at it every week.

Copy the `backups` folder to another computer or drive every week. A backup on
the same disk is lost with the disk.

Back up now:

```
docker compose run --rm backup /scripts/backup.sh now
```

Restore on a new computer: follow section 2 up to and including `.env`, using
the **same passphrase**, but do **not** start WasteLog yet (starting it fills
the database, and a restore needs an empty one). Put the backup file in
`backups`, then:

```
docker compose up -d db
docker compose run --rm backup /scripts/restore.sh <file name>
docker compose up -d
```

A restore only works into a new, empty database. Practise it once before you
need it.

## 7. Updating and stopping

Make a backup first, then:

```
git pull
docker compose up -d --build
```

`docker compose stop` stops WasteLog and keeps the data.

**Never run `docker compose down -v`.** The `-v` deletes the database.

## 8. When something is wrong

| Problem | What to do |
|---|---|
| A phone cannot open WasteLog | Check it is on the same network, the computer is on, and port 3010 is allowed in the firewall. |
| "Too many failed attempts" | Wait 15 minutes. |
| Someone forgot their password | An admin sets a new one under **Users**. |
| Someone has left | Open them under **Users** and untick **Active**. |
| Stickers open the wrong address | Fix `APP_URL` in `.env`, run `docker compose up -d`, print the stickers again. |
| "No backup has been made" | Set `BACKUP_PASSPHRASE` in `.env`, then `docker compose up -d`. |
| Anything else | `docker compose ps` shows what is running; `docker compose logs app` shows errors. |

## 9. Privacy and safety

- WasteLog stores weights and staff records. It has no place for patient data,
  so do not put any in the free-text boxes.
- Over your own network WasteLog uses plain HTTP. Keep it on a private network
  that guests cannot join. To use it over the internet, put it behind HTTPS.
  Do not open port 3010 to the internet.
- Some phones offer a full "install" only over HTTPS. Over plain HTTP, "Add to
  Home screen" still gives staff a shortcut.
