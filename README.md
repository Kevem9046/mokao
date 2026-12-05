# MOKAO - Plataforma de Simulados HCIA-Datacom

## Configurar Firebase gratuitamente

1. Acesse o Firebase Console: https://console.firebase.google.com/
2. Clique em **Criar um projeto** e siga as instrucoes.
3. Em **Criar app**, selecione o aplicativo Web.
4. Copie os valores da configuracao Web exibida.
   Use exatamente o campo `apiKey` desse app Web para `VITE_FIREBASE_API_KEY`; ele nao e a chave Gemini nem uma chave de servidor. Se a chave estiver incorreta ou incompleta, o Firebase recusara o login.
5. Crie o arquivo `.env` na raiz deste projeto:

```env
VITE_FIREBASE_API_KEY=valor_apiKey
VITE_FIREBASE_AUTH_DOMAIN=valor_authDomain
VITE_FIREBASE_PROJECT_ID=valor_projectId
VITE_FIREBASE_STORAGE_BUCKET=valor_storageBucket
VITE_FIREBASE_MESSAGING_SENDER_ID=valor_messagingSenderId
VITE_FIREBASE_APP_ID=valor_appId
```

6. No Firebase Console, abra **Authentication > Sign-in method** e habilite **E-mail/Senha**.
7. Abra **Firestore Database** e crie o banco no modo de producao.
8. Nas regras do Firestore, use:

```text
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /users/{userId}/results/{resultId} {
      allow read, create: if request.auth != null && request.auth.uid == userId;
      allow update, delete: if false;
    }
  }
}
```

9. Reinicie o servidor:

```bash
npm run dev
```

O plano Spark do Firebase oferece recursos suficientes para iniciar o projeto. Limites e disponibilidade podem variar conforme a localizacao e o uso.

## Configurar Gemini com seguranca

1. Acesse https://aistudio.google.com/apikey e entre na sua conta Google.
2. Crie uma chave de API e copie-a.
3. Para desenvolvimento local, adicione a chave ao arquivo `.env` na raiz do projeto:

```env
GEMINI_API_KEY=cole_sua_chave_aqui
```

4. No projeto da Vercel, adicione `GEMINI_API_KEY` em **Settings > Environment Variables** e selecione os ambientes usados. Mantenha essa variavel server-only: nao use o prefixo `VITE_`.
5. Configure tambem na Vercel as variaveis publicas `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN`, `VITE_FIREBASE_PROJECT_ID`, `VITE_FIREBASE_STORAGE_BUCKET`, `VITE_FIREBASE_MESSAGING_SENDER_ID` e `VITE_FIREBASE_APP_ID`. `VITE_FIREBASE_API_KEY` e usada pelo backend para validar a sessao Firebase.
6. Salve as variaveis e publique um novo deployment para que a funcao `/api/gemini` receba a configuracao.

O uso da IA requer que a pessoa esteja autenticada no Firebase. Nunca envie a chave Gemini em conversas ou publique o arquivo `.env`; esse arquivo nao deve ser enviado ao deploy. Para desenvolvimento, reinicie o servidor (`Ctrl+C` e `npm run dev`) depois de alterar as variaveis.
