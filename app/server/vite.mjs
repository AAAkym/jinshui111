import { dataDir } from './location.mjs';
import { createApi } from './api.mjs';
function install({middlewares}) {
  const api=createApi(dataDir('development'));
  middlewares.use(api);
  middlewares.use((req,res,next)=>{
    if(/^\/photos\/(aura|puzzle|book|childhood)\.jpg$/.test(req.url))
      req.url=req.url.replace('/photos/','/src/scene/materials/');
    next();
  });
}
export const marketPlugin={
  name:'park-api', configureServer:install,
  configurePreviewServer({middlewares}) {
    middlewares.use(createApi(dataDir('development')));
  }
};
