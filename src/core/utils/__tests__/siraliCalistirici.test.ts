import { siraliCalistirici } from '../siraliCalistirici';

test('işler iç içe geçmez, çağrı sırasıyla koşar', async () => {
    const sirala = siraliCalistirici();
    const iz: string[] = [];
    const is = (ad: string) => async () => {
        iz.push(`${ad}+`);
        await new Promise((r) => setTimeout(r, 1));
        iz.push(`${ad}-`);
        return ad;
    };
    await expect(Promise.all([sirala(is('a')), sirala(is('b'))])).resolves.toEqual(['a', 'b']);
    expect(iz).toEqual(['a+', 'a-', 'b+', 'b-']);
});

test('hata yalnız kendi çağıranına gider, sıradaki iş koşar', async () => {
    const sirala = siraliCalistirici();
    const hatali = sirala(() => Promise.reject(new Error('x')));
    const sonraki = sirala(async () => 1);
    await expect(hatali).rejects.toThrow('x');
    await expect(sonraki).resolves.toBe(1);
});
