-- Фото лише на Google Диску користувачів: у Supabase більше ніхто не може завантажити файл.
-- Старі файли можна далі відкривати й видаляти. Supabase → SQL Editor → New query → вставити → Run.
drop policy if exists "own files write" on storage.objects;
