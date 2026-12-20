import { Composition } from 'remotion';
import { ReelBase } from './ReelBase.jsx';
import { FPS, LARGURA, ALTURA, duracaoDoVideo } from './tempo.js';
import exemplo from './exemplo.json';

// Duração vem das palavras da narração (fim da última + respiro, 12–20s).
export function Root() {
  return (
    <Composition
      id="ReelBase"
      component={ReelBase}
      width={LARGURA}
      height={ALTURA}
      fps={FPS}
      durationInFrames={Math.round(duracaoDoVideo(exemplo.palavras) * FPS)}
      defaultProps={exemplo}
      calculateMetadata={({ props }) => ({ durationInFrames: Math.round(duracaoDoVideo(props.palavras) * FPS) })}
    />
  );
}
