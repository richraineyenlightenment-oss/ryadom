-- «Закладка» здесь чаще для книги, её могли и сшить. Ловим только покупку.
delete from private.stop_words where pattern = '(закладк|кладмен|мефедрон|амфетамін|амфетамин)';
insert into private.stop_words (pattern, reason) values ('кладмен|мефедрон|амфетам[іи]н|(купить|купити|продам|куплю) закладк', 'spam');
