const { S3Client, PutBucketPolicyCommand, GetBucketPolicyCommand } = require('@aws-sdk/client-s3');

const s3Client = new S3Client({
  endpoint: 'https://br-frosty-math-b9mad9z5.storage.c-7.eu-central-1.aws.neon.tech',
  region: 'eu-central-1',
  credentials: {
    accessKeyId: 'nak_live_a8289813ed924c58b10993be40d564f6',
    secretAccessKey: 'nsk_live_577e63f56665bbeca6578558a628408148f0dc4c3a6cad24b4a065e7d12df788',
  },
  forcePathStyle: true,
});

const bucketName = 'assets';

async function setupBucketPolicy() {
  try {
    console.log('📋 Проверяем текущую bucket policy...');
    
    // Проверяем текущую policy
    try {
      const currentPolicy = await s3Client.send(
        new GetBucketPolicyCommand({ Bucket: bucketName })
      );
      console.log('Текущая policy:', currentPolicy.Policy);
    } catch (error) {
      if (error.name === 'NoSuchBucketPolicy') {
        console.log('⚠️  Bucket policy не установлена');
      } else {
        console.error('Ошибка получения policy:', error);
      }
    }

    // Создаём policy для публичного чтения
    const publicReadPolicy = {
      Version: '2012-10-17',
      Statement: [
        {
          Sid: 'PublicRead',
          Effect: 'Allow',
          Principal: '*',
          Action: ['s3:GetObject'],
          Resource: [`arn:aws:s3:::${bucketName}/*`],
        },
      ],
    };

    console.log('\n🔧 Устанавливаем публичную bucket policy...');
    console.log(JSON.stringify(publicReadPolicy, null, 2));

    await s3Client.send(
      new PutBucketPolicyCommand({
        Bucket: bucketName,
        Policy: JSON.stringify(publicReadPolicy),
      })
    );

    console.log('\n✅ Bucket policy успешно установлена!');
    console.log('✅ Теперь все файлы в bucket доступны для публичного чтения');
    console.log('\n🔗 Попробуйте открыть изображение снова:');
    console.log('https://br-frosty-math-b9mad9z5.storage.c-7.eu-central-1.aws.neon.tech/assets/store-info/...');

  } catch (error) {
    console.error('❌ Ошибка:', error);
    
    if (error.name === 'AccessDenied') {
      console.error('\n⚠️  Недостаточно прав для установки bucket policy');
      console.error('Нужно установить policy через Neon Console:');
      console.error('1. Откройте https://console.neon.tech');
      console.error('2. Перейдите в Object Storage → bucket "assets"');
      console.error('3. Добавьте публичную read policy');
    }
  }
}

setupBucketPolicy();
