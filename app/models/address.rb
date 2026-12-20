# coding: utf-8
# frozen_string_literal: true

require 'related'

# This is the address model
class Address < ActiveRecord::Base
  has_paper_trail

  extend CommonClassMethods
  include CommonInstanceMethods
  include Related

  def controller
    'addresses'
  end

  # FIXME: add test
  def one_line
    parts = []

    parts << street unless street.nil?

    parts << town unless town.nil?

    parts << ("#{parish} församling") unless parish.nil?

    parts << "#{latitude},#{longitude}" unless latitude.nil? || longitude.nil? || parts.length.positive?

    return "Empty address: #{inspect}" if parts.length.zero?

    parts.join(', ')
  end

  def maps_address
    parts = []

    if latitude.nil? || longitude.nil?
      parts << street unless street.nil?
      parts << town unless town.nil?
      parts << parish if town.nil? && !parish.nil?
      parts << country unless country.nil?
    else
      parts << "#{latitude},#{longitude}"
    end

    return nil if parts.length.zero?

    parts.join(', ')
  end

  def merge(other)
    fields = %w[street town zipcode parish country source latitude longitude]
    fields.each do |field|
      unless send(field) == other.send(field)
        if send(field).nil?
          send("#{field}=", other.send(field))
        elsif !other.send(field).nil? # Both non-nil
          send("#{field}=", "#{send(field)} / #{other.send(field)}")
        end
      end
    end
  end

  def self.filtered_search(filters)
    addresses = Address.all

    filters.each do |filter|
      addresses = addresses.where("town LIKE \"%#{filter}%\" OR street LIKE \"%#{filter}%\" OR zipcode LIKE \"%#{filter}%\" OR parish LIKE \"%#{filter}%\" OR country LIKE \"%#{filter}%\"")
    end
    addresses.order(:street, :town, :zipcode, :parish, :country)
  end

  def limited_attributes
    attributes.update({
                        _type_: 'Address',
                        maps_address:
                      })
  end

  def all_attributes
    limited_attributes.update(extras)
  end

  def self.with_associations
    self
  end

  def hint
    hint_by_position
  end

  def hint_by_position
    objects = []
    unless latitude.nil? || longitude.nil?
      distance_m = 20_000.0
      latitude_delta = distance_m / 111_132
      longitude_delta = distance_m / (111_132 * Math.cos(latitude * Math::PI / 360))

      addresses = Address.where(
        'latitude > :min AND latitude < :max',
        min: latitude - latitude_delta,
        max: latitude + latitude_delta
      ).where(
        'longitude > :min AND longitude < :max',
        min: longitude - longitude_delta,
        max: longitude + longitude_delta
      )

      address_ids = addresses.map { |a| { _type_: 'Address', id: a.id } }
      objects.concat(related(address_ids, limit_attributes: true))
    end

    objects
  end
end
