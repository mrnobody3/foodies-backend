import prisma from '../../prisma/client.ts';

export const getTestimonials = async () => {
  const testimonials = await prisma.testimonial.findMany({
    select: {
      id: true,
      testimonial: true,
      owner: {
        select: {
          name: true,
        },
      },
    },
    orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
    take: 3,
  });

  return testimonials.map(({ id, testimonial, owner }) => ({
    id,
    name: owner.name,
    testimonial,
  }));
};
