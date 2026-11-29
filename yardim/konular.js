// "Nasıl yaparım?" — bütün bölümlerin konuları tek listede (arama ve PDF kılavuz aynı kaynaktan).
import { KONULAR_MAKINE } from './konular-makine.js?v=20261129a';
import { KONULAR_MEKA } from './konular-meka.js?v=20261129a';
import { KONULAR_TEKSTIL } from './konular-tekstil.js?v=20261129a';

export const KONULAR = [...KONULAR_MAKINE, ...KONULAR_MEKA, ...KONULAR_TEKSTIL];
