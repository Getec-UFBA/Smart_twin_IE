// © 2024-2026 GETEC - Escola Politécnica da UFBA. Todos os direitos reservados. Veja o arquivo LICENSE.

import { describe, it, expect, vi } from 'vitest';
import { render } from '@testing-library/react';

vi.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key: string) => key }) }));

import ProcessingStatus from '../ProcessingStatus';

describe('Espera do processamento', () => {
  it('mostra a foto em análise e libera a anterior da memória', () => {
    URL.createObjectURL = vi.fn((file: Blob | MediaSource) => `blob:${(file as File).name}`);
    URL.revokeObjectURL = vi.fn();
    const status = (name: File) => <ProcessingStatus type="images" file={name} index={0} total={2} progress={10} status="" onCancel={vi.fn()} />;
    const [first, second] = [new File(['1'], 'a.jpg'), new File(['2'], 'b.jpg')];
    const { container, rerender } = render(status(first));
    expect(container.querySelector('img')).toHaveAttribute('src', 'blob:a.jpg');
    rerender(status(second));
    expect(container.querySelector('img')).toHaveAttribute('src', 'blob:b.jpg');
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:a.jpg');
  });
});
