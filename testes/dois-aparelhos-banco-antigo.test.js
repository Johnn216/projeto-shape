// Os mesmos cenários de dois-aparelhos.test.js com o banco sem a migração 012: o app baixa a conta inteira, como antes.
'use strict';
process.env.BANCO_ANTIGO = '1';
require('./dois-aparelhos.test.js');
