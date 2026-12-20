import {
  Injectable,
  BadRequestException,
  Inject,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import Groq from 'groq-sdk';
import { ChatRequestDto } from './dto';

@Injectable()
export class AiService {
  private readonly chatHistory: Map<
    string,
    Array<{ role: 'system' | 'user' | 'assistant'; content: string }>
  > = new Map();

  constructor(@Inject(ConfigService) private configService: ConfigService) {
  }

  async chat(dto: ChatRequestDto): Promise<{ message: string }> {
    const { message, sessionId, context } = dto;

    if (!message || !sessionId) {
      throw new BadRequestException('Message and sessionId are required');
    }

    // Get or create chat history for this session
    if (!this.chatHistory.has(sessionId)) {
      this.chatHistory.set(sessionId, []);
    }

    const history = this.chatHistory.get(sessionId)!;

    // Refresh the system prompt for existing sessions so updated business facts
    // take effect without requiring the customer to start a new chat.
    const systemPrompt = this.getSystemPrompt(context?.locale || 'ru');
    if (history.length === 0) {
      history.push({ role: 'system', content: systemPrompt });
    } else if (history[0]?.role === 'system') {
      history[0].content = systemPrompt;
    }

    // Add user message to history
    history.push({ role: 'user', content: message });

    // Keep only the system prompt and the latest 10 message pairs.
    if (history.length > 21) {
      history.splice(1, history.length - 21);
    }

    const paymentQuestionPhrases = [
      'способы оплаты',
      'способ оплаты',
      'как оплатить',
      'чем оплатить',
      'төлөө ыкмалары',
      'төлөм жолдору',
      'төлөм ыкмалары',
      'төлөө жолдору',
    ];
    const normalizedMessage = message.toLocaleLowerCase();
    const isPaymentQuestion = paymentQuestionPhrases.some((phrase) => normalizedMessage.includes(phrase));

    const deliveryQuestionPhrases = [
      'доставка',
      'доставк',
      'доставляете',
      'доставляете ли',
      'доставить',
      'стоимость доставки',
      'цена доставки',
      'доставка по кыргызстану',
      'жеткирүү',
      'жеткир',
      'жеткирип бересиңер',
      'жеткирип бересиз',
      'жеткирүү акысы',
      'жеткирүү баасы',
      'кыргызстан боюнча',
    ];
    const isDeliveryQuestion = deliveryQuestionPhrases.some((phrase) => normalizedMessage.includes(phrase));

    if (isDeliveryQuestion) {
      const deliveryAnswer = context?.locale === 'ky'
        ? 'Ооба, Кыргызстан боюнча жеткиребиз. Соода жайлары Бишкекте, Дордой жана Шанхай базарларында. Жеткирүү акысы жеткирүүчү жерге жараша болот; так сумманы толук дарегиңизди алгандан кийин, буйрутманы ырастоодон мурда айтабыз.'
        : 'Да, доставляем по всему Кыргызстану. Торговые площадки находятся в Бишкеке, на Дордое и Шанхае. Стоимость доставки зависит от места доставки; точную сумму сообщим после получения полного адреса и до подтверждения заказа.';
      history.push({ role: 'assistant', content: deliveryAnswer });
      return { message: deliveryAnswer };
    }

    if (isPaymentQuestion) {
      const paymentAnswer = context?.locale === 'ky'
        ? 'Төлөө ыкмаларын жана шарттарын дүкөндөн тактаңыз.'
        : 'Способы и условия оплаты уточните у магазина.';
      history.push({ role: 'assistant', content: paymentAnswer });
      return { message: paymentAnswer };
    }

    try {
      const apiKey = this.configService.get<string>('GROQ_API_KEY');
      if (!apiKey) {
        throw new ServiceUnavailableException(
          'AI chat is not configured. Set GROQ_API_KEY in backend/.env.',
        );
      }

      const groq = new Groq({ apiKey });
      const completion = await groq.chat.completions.create({
        model: this.configService.get<string>('GROQ_MODEL') || 'openai/gpt-oss-20b',
        messages: history,
        temperature: 0.7,
        max_tokens: 500,
        top_p: 0.9,
      });

      const localizedInstallmentPage = context?.locale === 'ky'
        ? '«Бөлүп төлөө» барагы'
        : 'страница «Рассрочка»';
      const assistantMessage = (completion.choices[0]?.message?.content || 'Извините, не могу ответить.')
        .replace(/\*/g, '')
        .replace(/\/installment\b/gi, localizedInstallmentPage)
        .replace(/\binstallment\b/gi, localizedInstallmentPage)
        .trim();

      // Add assistant response to history
      history.push({ role: 'assistant', content: assistantMessage });

      return { message: assistantMessage };
    } catch (error: unknown) {
      console.error('❌ Groq API Error:', error instanceof Error ? error.message : 'Unknown error');
      
      const locale = context?.locale || 'ru';
      const errorMessage = locale === 'ru'
        ? 'Извините, произошла ошибка при обработке вашего запроса. Попробуйте еще раз. 😔'
        : 'Кечиресиз, суроонузду иштетүүдө ката кетти. Кайра аракет кылыңыз. 😔';

      return { message: errorMessage };
    }
  }

  private getSystemPrompt(locale: string): string {
    if (locale === 'ky') return `Сен KANS OPTOM дүкөнүнүн жардамчысысың. Дүкөн Бишкекте Дордой жана Шанхай соода жайларында кеңсе буюмдарын дүңүнөн сатат. Кыргызстан боюнча жеткирет. Дарек такталганда жеткирүү баасын дүкөндөн тактоону сунушта. Өзү алып кетүү мүмкүнчүлүгүн убада кылба. Товардын баасын, санын, төлөм шарттарын же мөөнөттү маалымат жок болсо ойлоп таппа. Кардардын тилинде кыска жана сылык жооп бер.`;
    return `Ты помощник KANS OPTOM, оптового магазина канцелярских товаров в Бишкеке. Торговые площадки находятся на Дордое и Шанхае. Доставка по Кыргызстану. Предложи уточнить стоимость доставки у магазина по полному адресу. Не обещай самовывоз. Не придумывай цены, остатки, способы оплаты и сроки. Отвечай кратко и вежливо на языке клиента.`;
  }

  getChatHistory(sessionId: string) {
    return this.chatHistory.get(sessionId) || [];
  }

  clearChatHistory(sessionId: string) {
    this.chatHistory.delete(sessionId);
  }
}
