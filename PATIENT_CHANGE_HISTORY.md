# Änderungen an Patientendaten

## Aktuelle Clients

Seite 1 des Ambulanzprotokolls verwendet serverseitige Feldversionen für die
Zusammenführung. GET liefert `fieldVersions` mit einem Dezimalstring je Feld;
`"0"` bedeutet, dass noch keine akzeptierte Änderung für das Feld vorhanden ist.
Ein Entwurf sendet nur geänderte Felder mit den Versionen, auf deren Grundlage
sie bearbeitet wurden:

```json
{
  "status": "draft",
  "baseFieldVersions": { "form.patient.vorname": "0" },
  "formState": { "patient": { "vorname": "Anna" } }
}
```

Das Backend vergleicht Feldstand und Version innerhalb der Patientensperre.
Ein zwischenzeitlich geändertes Feld mit abweichendem Wert wird mit
`rejectedChanges` und `stale_version` abgelehnt; andere Felder können gespeichert
werden. Listen gelten als ein Feld. Bei Finalisierung muss der Client die Versionen
aller Felder des geprüften Stands senden. Ein veralteter Stand verhindert die
Finalisierung; finalisierte Protokolle bleiben unveränderbar.

Offline-Änderungen und ihre Basisversionen bleiben lokal gespeichert. Verworfene
Angaben sowie ältere Entwürfe ohne verlässliche Basis werden getrennt zur
Wiederherstellung gesichert und können im Formular als JSON exportiert werden.
Sie werden nicht automatisch gegen einen unbekannten Serverstand überschrieben.
Der neue Client benötigt die API mit `fieldVersions`; solange diese fehlt, bleiben
Änderungen lokal. Die API muss daher vor dem Client aktualisiert werden.

Triage, Atmung, Position und die separate Triage-Körperkarte sind unmittelbare
Online-Schreibvorgänge. Der aktuelle Client überlässt ihre Zeitvergabe dem Server.
Aufeinanderfolgende Änderungen derselben Körperregion werden im Client serialisiert.
Die separate Körperkarte hat keine dauerhafte Offline-Warteschlange.

## Ältere Clients

Ältere Clients können weiterhin `changedAt` und `fieldChangedAt` senden. Für sie
entscheidet die Bearbeitungszeit über Feldkonflikte; falsche Geräteuhren können
Änderungen zurückweisen oder spätere Änderungen blockieren. Mehr als fünf Minuten
in der Zukunft liegende Zeitangaben werden mit HTTP 400 abgewiesen. Bereits
akzeptierte zukünftige Zeitstempel werden durch die Umstellung nicht repariert.
Zeitbasierte Clients müssen daher aktualisiert werden; eine etwaige Korrektur von
Bestandsdaten erfordert eine gesonderte Prüfung.

Vergleich, Speicherung und Historieneintrag erfolgen innerhalb einer Transaktion
mit Patientensperre. Nicht gesendete Felder bleiben unverändert; explizite leere
Werte werden als Eingabe behandelt. Verworfene Änderungen werden angezeigt.

## Änderungsverlauf

Aktuelle Werte stehen in den bestehenden Fachtabellen. Die gemeinsame Tabelle
`patient_changes` protokolliert übermittelte Änderungen und deren Entscheidung:

| Angaben | Bedeutung |
| --- | --- |
| `Id`, `PatientId`, `FieldId` | Eintrag, Patient und betroffenes Feld |
| `Value` | Übermittelter Wert als JSON, auch bei Ablehnung |
| `ChangedAt` | Serverzeit bei versionsbasierten Änderungen; sonst übermittelte Bearbeitungszeit |
| `ReceivedAt` | Serverzeit beim Beginn der Verarbeitungssitzung |
| `Accepted`, `Reason` | Entscheidung und Begründung |
| `ActorId`, `DeviceId` | Identität aus der Anmeldung und optionale Gerätekennung |

Die festen Feldnummern stehen in `ChangeFields.cs` und dürfen nicht für andere
Felder wiederverwendet werden. Versionsbasierte identische Wiederholungen ändern den Feldstand nicht.
Ältere zeitbasierte Clients erkennen Wiederholungen über Patient, Feld, Zeit und Wert. Ein gemeinsam verwendeter QR-Login identifiziert
keinen einzelnen Sanitäter. Die aktuelle Clientanbindung sendet keine `deviceId`.

Die Historie ist mit derselben Patienten- und Einsatzberechtigung wie beim Bearbeiten
über die API abrufbar:

```text
GET /api/v2/persons/{patientId}/changes?limit=50&beforeId=1234
```

Die Antwort enthält `items` und bei weiteren Einträgen `nextBeforeId`. Es werden
höchstens 100 Einträge pro Seite ausgegeben, die zuletzt gespeicherten zuerst.
Die Historie wächst mit den gespeicherten Änderungen; automatische Löschung oder
Archivierung ist nicht vorgesehen.

## Einrichtung

Die Migration `20261103202048_AddPatientChangeHistory` erstellt die Tabelle und
übernimmt vorhandene Werte als Ausgangseinträge (`baseline`). Frühere Bearbeitungen
lassen sich daraus nicht rekonstruieren. Die Migration muss vor dem API-Start
angewendet werden; im DEV-Modus geschieht das automatisch.

