jest.mock('@numerum-tech/yeriasdk', () => ({
    YeriaApp: jest.fn(),
    YeriaUI: {}
}));

const { YeriaApp } = require('@numerum-tech/yeriasdk');
const originalEnv = { ...process.env };

afterEach(() => {
    process.env = { ...originalEnv };
    jest.resetModules();
    jest.clearAllMocks();
});

test('configures the Traktivo palette as global Yeria branding', () => {
    process.env.YERIA_APP_ID = 'traktivo-test';
    process.env.YERIA_BASE_URL = 'https://yeria.example/api';
    process.env.SERVICE_ED25519_PRIVATE_KEY = require('crypto')
        .generateKeyPairSync('ed25519')
        .privateKey.export({ type: 'pkcs8', format: 'pem' });

    const { getYeriaApp } = require('../src/utils/yeria');
    getYeriaApp();

    expect(YeriaApp).toHaveBeenCalledWith(expect.objectContaining({
        branding: {
            primary: '#183B22',
            secondary: '#F4C427'
        }
    }));
});
