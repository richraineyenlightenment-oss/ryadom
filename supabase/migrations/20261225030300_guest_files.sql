-- Гость не мог открыть ни одного файла: общая политика заглядывала в messages, а к ним у гостя нет прав, и запрос падал целиком.
-- Правила те же, но проверка файлов из разговоров теперь только для вошедших.
drop policy "видеть файлы" on storage.objects;
create policy "видеть файлы" on storage.objects for select using (
  (storage.foldername(name))[1] = (select auth.uid())::text or bucket_id = 'worlds'
  or (bucket_id = 'things' and exists (select 1 from public.thing_files f where name in (f.path, f.thumb_path))));
create policy "видеть файлы разговоров" on storage.objects for select to authenticated using (
  bucket_id = 'talks' and exists (select 1 from public.messages m where m.file ->> 'path' = name));
