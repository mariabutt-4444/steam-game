
import sqlite3

db_path = "data/steam.db"

conn = sqlite3.connect(db_path)
cursor = conn.cursor()

# Display all database tables
cursor.execute("SELECT name FROM sqlite_master WHERE type='table'")
tables = cursor.fetchall()

print("Database tables:")
for table in tables:
    print(table[0])

# Check games count if games table exists
if ("games",) in tables:
    cursor.execute("SELECT COUNT(*) FROM games")
    print("\nTotal games:", cursor.fetchone()[0])

    cursor.execute("SELECT * FROM games LIMIT 5")
    print("\nFirst 5 records:")
    for row in cursor.fetchall():
        print(row)
else:
    print("\nNo 'games' table found. Check the table names above.")

conn.close()
