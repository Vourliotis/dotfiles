--   _       _ _     _
--  (_)_ __ (_) |_  | |_   _  __ _
--  | | '_ \| | __| | | | | |/ _` |
--  | | | | | | |_ _| | |_| | (_| |
--  |_|_| |_|_|\__(_)_|\__,_|\__,_|
--
-- Each device takes its keymap from its home Rex server, which reads this
-- config from its own disk:
--   Linux:   ~/.config/rex/
--   Windows: %AppData%\rex\
-- Apply changes with `rex config reload`, inspect them with `rex keymap`.

require('core')
