/**
 * Ambiente de demonstração (banca / Demo Day).
 *
 * Só existe no projeto Firebase de demonstração, que tem APP_DEMO=true no
 * arquivo functions/.env.<id-do-projeto> (fora do git).
 */
export const isDemo = () => process.env.APP_DEMO === 'true';
